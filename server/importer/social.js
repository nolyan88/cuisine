import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { db, getSetting, DATA_DIR } from '../db.js';
import { downloadImage } from './images.js';
import { guessAisle } from '../aisles.js';

const run = promisify(execFile);
const UA = 'Mozilla/5.0 (compatible; CuisineBot/1.0)';
const YTDLP = process.env.YTDLP_PATH || 'yt-dlp';

export const DEFAULT_BASE = 'https://api.mammouth.ai/v1';
export const DEFAULT_MODEL = 'gpt-4.1';
export const DEFAULT_STT_BASE = 'https://api.openai.com/v1';
export const DEFAULT_STT_MODEL = 'whisper-1';
export const DEFAULT_MAX_MINUTES = 20;

export function isSocialUrl(url) {
  try {
    const h = new URL(url).hostname.replace(/^www\./, '').replace(/^m\./, '');
    return /(^|\.)(tiktok\.com|vm\.tiktok\.com|instagram\.com|youtube\.com|youtu\.be)$/.test(h);
  } catch {
    return false;
  }
}

/* ---------- Réglages ---------- */

function aiKey() {
  return getSetting('ai_key', '') || process.env.AI_API_KEY || '';
}
function aiBase() {
  return (getSetting('ai_base_url', '') || DEFAULT_BASE).replace(/\/+$/, '');
}
function sttBase() {
  return (getSetting('stt_base_url', '') || process.env.STT_BASE_URL || DEFAULT_STT_BASE).replace(/\/+$/, '');
}
function sttKey() {
  const k = getSetting('stt_key', '') || process.env.STT_API_KEY || '';
  if (k) return k;
  // Même fournisseur que l'IA de texte : on réutilise sa clé
  return sttBase() === aiBase() ? aiKey() : '';
}
function transcribeEnabled() {
  return getSetting('transcribe_enabled', '1') !== '0';
}
function maxSeconds() {
  return (Number(getSetting('transcribe_max_minutes', String(DEFAULT_MAX_MINUTES))) || DEFAULT_MAX_MINUTES) * 60;
}
// Téléchargement de la vidéo sur le serveur (activé par défaut)
function videoDownloadEnabled() {
  return getSetting('video_download_enabled', '1') !== '0';
}

/* ---------- Récupération des métadonnées ---------- */

async function fetchOembed(url) {
  const host = new URL(url).hostname;
  let endpoint;
  if (/tiktok/.test(host)) endpoint = `https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`;
  else if (/youtube|youtu\.be/.test(host)) endpoint = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`;
  else return null;
  const res = await fetch(endpoint, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) return null;
  return res.json();
}

async function fetchMeta(url) {
  // Repli : balises og:description / og:image de la page
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, 'Accept-Language': 'fr,en;q=0.8' },
      redirect: 'follow',
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return null;
    const html = await res.text();
    const pick = (prop) => {
      const m =
        html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']*)["']`, 'i')) ||
        html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${prop}["']`, 'i'));
      return m
        ? m[1]
            .replace(/"/g, '"')
            .replace(/&/g, '&')
            .replace(/'/g, "'")
            .replace(/'/g, "'")
        : '';
    };
    return {
      title: pick('og:title'),
      description: pick('og:description') || pick('description'),
      thumbnail_url: pick('og:image'),
    };
  } catch {
    return null;
  }
}

// Infos complètes de la vidéo via yt-dlp (description, sous-titres, durée...)
async function ytInfo(url) {
  try {
    const { stdout } = await run(
      YTDLP,
      ['-J', '--no-warnings', '--no-playlist', '--skip-download', url],
      { timeout: 60000, maxBuffer: 50 * 1024 * 1024 }
    );
    return JSON.parse(stdout);
  } catch (e) {
    if (e.code === 'ENOENT') return { _missing: true };
    return null;
  }
}

/* ---------- Sous-titres ---------- */

function pickTrack(map) {
  if (!map) return null;
  const keys = Object.keys(map);
  if (!keys.length) return null;
  const order = [
    (k) => k.endsWith('-orig'),
    (k) => k === 'fr',
    (k) => k.startsWith('fr'),
    (k) => k === 'en',
    (k) => k.startsWith('en'),
  ];
  for (const test of order) {
    const k = keys.find(test);
    if (k) return map[k];
  }
  return map[keys[0]];
}

function vttToText(vtt) {
  const out = [];
  for (let line of vtt.split(/\r?\n/)) {
    line = line.trim();
    if (!line || line === 'WEBVTT' || line.includes('-->') || /^\d+$/.test(line)) continue;
    if (/^(Kind|Language|NOTE|STYLE):?/.test(line)) continue;
    line = line.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
    if (line && out[out.length - 1] !== line) out.push(line);
  }
  return out.join(' ').replace(/\s+/g, ' ').trim();
}

async function fetchSubtitles(info) {
  const track = pickTrack(info.subtitles) || pickTrack(info.automatic_captions);
  const fmt = track?.find?.((f) => f.ext === 'vtt');
  if (!fmt?.url) return '';
  const res = await fetch(fmt.url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) return '';
  return vttToText(await res.text());
}

/* ---------- Transcription audio (Whisper) ---------- */

async function transcribeAudio(url) {
  const key = sttKey();
  if (!key) throw new Error('clé de transcription absente');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cuisine-'));
  try {
    await run(
      YTDLP,
      [
        '--no-playlist', '--no-warnings',
        '-f', 'ba/b',
        '-x', '--audio-format', 'mp3',
        '--postprocessor-args', 'ffmpeg:-ac 1 -ar 16000 -b:a 32k',
        '-o', path.join(dir, 'audio.%(ext)s'),
        url,
      ],
      { timeout: 180000, maxBuffer: 10 * 1024 * 1024 }
    );
    const file = (await fs.readdir(dir)).find((n) => n.endsWith('.mp3'));
    if (!file) throw new Error('audio introuvable');
    const buf = await fs.readFile(path.join(dir, file));
    if (buf.length > 24 * 1024 * 1024) throw new Error('fichier audio trop gros');

    const form = new FormData();
    form.append('file', new Blob([buf], { type: 'audio/mpeg' }), 'audio.mp3');
    form.append('model', getSetting('stt_model', '') || DEFAULT_STT_MODEL);
    form.append('response_format', 'text');

    const res = await fetch(`${sttBase()}/audio/transcriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}` },
      body: form,
      signal: AbortSignal.timeout(180000),
    });
    if (!res.ok) throw new Error(`API transcription ${res.status} : ${(await res.text()).slice(0, 150)}`);
    return (await res.text()).trim();
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

/* ---------- Téléchargement de la vidéo (MP4) ---------- */

// Dernière erreur de téléchargement (pour l'afficher dans la note)
let lastVideoError = '';

// Télécharge la vidéo dans /data/videos/recette-<id>.mp4 et renvoie le nom du fichier
// (ou null si impossible). Ne bloque jamais l'import : l'erreur est loggée et mémorisée.
async function downloadVideo(url, id) {
  lastVideoError = '';
  if (!videoDownloadEnabled()) {
    lastVideoError = 'téléchargement vidéo désactivé';
    return null;
  }
  const dir = path.join(DATA_DIR, 'videos');
  await fs.mkdir(dir, { recursive: true });
  const name = `recette-${id}.mp4`;
  const target = path.join(dir, name);
  const tmpBase = path.join(dir, `recette-${id}.part`);
  try {
    await run(
      YTDLP,
      [
        '--no-playlist', '--no-warnings',
        // Format tolérant : meilleur MP4 si possible, sinon n'importe quel format, remuxé en MP4
        '-f', 'b[ext=mp4]/bv*+ba/b',
        '--merge-output-format', 'mp4',
        '--remux-video', 'mp4',
        '--max-filesize', '200M',
        '-o', `${tmpBase}.%(ext)s`,
        url,
      ],
      { timeout: 300000, maxBuffer: 10 * 1024 * 1024 }
    );
    const file = (await fs.readdir(dir)).find((n) => n.startsWith(`recette-${id}.part.`));
    if (!file) throw new Error('fichier non créé par yt-dlp');
    await fs.rename(path.join(dir, file), target);
    return name;
  } catch (e) {
    const detail = String(e.stderr || e.message || e).trim().split('\n').slice(-2).join(' ').slice(0, 250);
    lastVideoError = detail;
    console.error(`[video] échec du téléchargement (recette ${id}) : ${detail}`);
    const files = await fs.readdir(dir).catch(() => []);
    for (const f of files) {
      if (f.startsWith(`recette-${id}.part`)) await fs.rm(path.join(dir, f), { force: true }).catch(() => {});
    }
    return null;
  }
}

// Télécharge la vidéo d'une recette et mémorise le fichier. Renvoie true si OK.
async function attachVideo(id, url) {
  const file = await downloadVideo(url, id);
  if (!file) return false;
  db.prepare('UPDATE recipes SET video_file = ? WHERE id = ?').run(file, id);
  return true;
}

/* ---------- Collecte de tout le texte disponible ---------- */

async function collect(url) {
  let info = null;
  try {
    info = await fetchOembed(url);
  } catch {}
  const meta = await fetchMeta(url);
  const yt = await ytInfo(url);
  const ytOk = yt && !yt._missing;

  const caption = info?.title || (ytOk && yt.title) || meta?.title || '';
  const author = info?.author_name || (ytOk && (yt.uploader || yt.channel)) || '';
  const description = (ytOk && yt.description) || meta?.description || '';
  const thumb = info?.thumbnail_url || (ytOk && yt.thumbnail) || meta?.thumbnail_url || null;

  const used = [];
  const notes = [];
  if (caption || description) used.push('légende');

  let transcript = '';
  if (ytOk) {
    try {
      transcript = await fetchSubtitles(yt);
      if (transcript) used.push('sous-titres');
    } catch {}
  } else if (yt?._missing) {
    notes.push('yt-dlp non installé');
  }

  if (!transcript && transcribeEnabled() && !yt?._missing) {
    if (!sttKey()) notes.push('pas de clé de transcription');
    else if (ytOk && yt.duration && yt.duration > maxSeconds()) notes.push('vidéo trop longue pour la transcription');
    else {
      try {
        transcript = await transcribeAudio(url);
        if (transcript) used.push('audio');
      } catch (e) {
        notes.push(`transcription impossible (${e.message})`);
      }
    }
  }

  const legend = [caption, description].filter((t, i, a) => t && a.indexOf(t) === i).join('\n\n');
  return { caption, author, description, legend, thumb, transcript, used, notes };
}

function buildPrompt(c) {
  const parts = [`Auteur : ${c.author || 'inconnu'}`];
  if (c.legend) parts.push(`Légende / description :\n${c.legend.slice(0, 6000)}`);
  if (c.transcript) parts.push(`Transcription de ce qui est dit dans la vidéo :\n${c.transcript.slice(0, 15000)}`);
  return parts.join('\n\n');
}

/* ---------- IA ---------- */

const PROMPT = `Tu extrais une recette de cuisine à partir d'une vidéo de réseau social (TikTok, YouTube...).
Tu reçois la légende/description et, si disponible, la transcription de ce qui est dit dans la vidéo
(la transcription peut contenir des fautes de reconnaissance vocale : corrige-les avec bon sens).
Combine les deux sources : les quantités et étapes sont souvent dites à l'oral.
Réponds UNIQUEMENT par un objet JSON valide, sans texte autour, de la forme :
{
  "is_recipe": true,
  "title": "...",
  "description": "une phrase",
  "category": "Plat principal | Entrée | Dessert | Gâteau | Pain & brioche | Apéritif | Soupe | Salade | Boisson | Autre",
  "diet": "" ou "végétarien" ou "végétal" ou "plat relevé",
  "difficulty": "facile | moyen | difficile",
  "prep_minutes": 0,
  "cook_minutes": 0,
  "servings": 4,
  "tags": "mot1, mot2",
  "ingredients": [{"qty": 200, "unit": "g", "name": "farine"}],
  "steps": [{"text": "...", "timer_seconds": 600}]
}
Règles : n'invente RIEN qui ne figure pas dans les sources. Si elles ne contiennent pas assez d'informations pour une vraie recette (au moins les ingrédients), renvoie {"is_recipe": false}.
qty est un nombre ou null, unit une chaîne courte ("g", "ml", "c. à soupe", "" ...). timer_seconds uniquement si une durée explicite figure dans l'étape, sinon null. Écris en français, même si la vidéo est dans une autre langue.`;

async function structureWithAI(text) {
  const key = aiKey();
  if (!key) throw new Error('Clé API IA manquante (à saisir dans Import → Réglages IA)');
  const model = getSetting('ai_model', '') || DEFAULT_MODEL;

  const res = await fetch(`${aiBase()}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      temperature: 0,
      max_tokens: 3000,
      messages: [
        { role: 'system', content: PROMPT },
        { role: 'user', content: text },
      ],
    }),
    signal: AbortSignal.timeout(90000),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`API IA ${res.status} : ${t.slice(0, 200)}`);
  }
  const data = await res.json();
  const out = data.choices?.[0]?.message?.content || '';
  const m = out.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('Réponse IA illisible');
  return JSON.parse(m[0]);
}

function isValidRecipe(r) {
  return r?.is_recipe && Array.isArray(r.ingredients) && r.ingredients.length > 0;
}

function sourceNameFor(url, author) {
  const host = new URL(url).hostname.replace(/^www\./, '');
  const name = /tiktok/.test(host) ? 'TikTok' : /instagram/.test(host) ? 'Instagram' : 'YouTube';
  return author ? `${name} · ${author}` : name;
}

// Écrit le contenu structuré par l'IA dans une recette existante
function applyStructured(id, r, url) {
  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE recipes SET title = ?, description = ?, category = ?, diet = ?, difficulty = ?,
       prep_minutes = ?, cook_minutes = ?, servings = ?, tags = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
    ).run(
      String(r.title || '').slice(0, 200) || 'Recette',
      String(r.description || '').slice(0, 500),
      r.category || '',
      r.diet || '',
      ['facile', 'moyen', 'difficile'].includes(r.difficulty) ? r.difficulty : 'moyen',
      Number(r.prep_minutes) || 0,
      Number(r.cook_minutes) || 0,
      Number(r.servings) || 4,
      String(r.tags || ''),
      id
    );
    db.prepare('DELETE FROM ingredients WHERE recipe_id = ?').run(id);
    db.prepare('DELETE FROM steps WHERE recipe_id = ?').run(id);
    const insIng = db.prepare('INSERT INTO ingredients (recipe_id, position, qty, unit, name, aisle) VALUES (?,?,?,?,?,?)');
    r.ingredients.forEach((i, n) => {
      if (!i?.name) return;
      const qty = i.qty === '' || i.qty == null || isNaN(Number(i.qty)) ? null : Number(i.qty);
      insIng.run(id, n, qty, i.unit || '', String(i.name), guessAisle(String(i.name)));
    });
    const steps = Array.isArray(r.steps) && r.steps.length
      ? r.steps
      : [{ text: `Voir la vidéo d'origine : ${url}`, timer_seconds: null }];
    const insStep = db.prepare('INSERT INTO steps (recipe_id, position, text, timer_seconds) VALUES (?,?,?,?)');
    steps.forEach((s, n) => {
      if (!s?.text) return;
      insStep.run(id, n, String(s.text), s.timer_seconds ? Number(s.timer_seconds) : null);
    });
  });
  tx();
}

function insertBase(url, c, image) {
  const sourceName = sourceNameFor(url, c.author);
  const baseName = sourceName.split(' · ')[0];
  const title = (c.caption.split('\n')[0] || `Vidéo ${baseName}`).slice(0, 120);
  const ins = db
    .prepare(
      `INSERT INTO recipes (title, description, image, source_url, source_name, category, diet, difficulty,
       prep_minutes, cook_minutes, servings, tags, video_url) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
    )
    .run(title, c.legend.slice(0, 2000), image, url, sourceName, '', '', 'moyen', 0, 0, 4, 'vidéo', url);
  return { id: ins.lastInsertRowid, title };
}

function makeNote(c, extra) {
  const lus = c.used.length ? `Sources lues : ${c.used.join(', ')}` : 'Aucune source lue';
  return [lus, ...c.notes, extra].filter(Boolean).join(' · ');
}

// Ajoute à la note la raison de l'échec du téléchargement vidéo
function withVideoNote(note, video) {
  return video ? note : `${note} · Vidéo non téléchargée : ${lastVideoError || 'raison inconnue'}`;
}

// Lance l'IA sur une recette déjà enregistrée
async function analyse(id, url, c) {
  const text = buildPrompt(c);
  if (!aiKey()) return { auto: false, note: makeNote(c, 'Clé IA non configurée : ingrédients à saisir à la main') };
  if ((c.legend + c.transcript).trim().length < 30) {
    return { auto: false, note: makeNote(c, 'Pas assez de texte : ingrédients à saisir à la main') };
  }
  try {
    const r = await structureWithAI(text);
    if (isValidRecipe(r)) {
      applyStructured(id, r, url);
      return { auto: true, note: makeNote(c) };
    }
    return { auto: false, note: makeNote(c, 'Aucune recette trouvée : ingrédients à saisir à la main') };
  } catch (e) {
    return { auto: false, note: makeNote(c, `IA indisponible (${e.message})`) };
  }
}

/* ---------- Fonctions exportées ---------- */

// Enregistre le lien puis tente de créer automatiquement la recette
// (légende + sous-titres ou transcription audio), et télécharge la vidéo
export async function saveSocialLink(url) {
  const exists = db.prepare('SELECT id FROM recipes WHERE source_url = ?').get(url);
  if (exists) return { ok: false, reason: 'Déjà enregistrée', id: exists.id };

  const c = await collect(url);
  let image = null;
  try {
    image = await downloadImage(c.thumb);
  } catch {}

  const { id, title } = insertBase(url, c, image);
  const { auto, note } = await analyse(id, url, c);
  const video = await attachVideo(id, url);
  const finalTitle = db.prepare('SELECT title FROM recipes WHERE id = ?').get(id)?.title || title;
  return { ok: true, id, title: finalTitle, auto, video, note: withVideoNote(note, video) };
}

// Relance l'analyse IA sur une recette TikTok / YouTube existante
// (télécharge aussi la vidéo si elle n'est pas encore sur le serveur)
export async function reanalyzeSocial(id) {
  const rec = db
    .prepare('SELECT id, source_url, video_url, video_file, image FROM recipes WHERE id = ?')
    .get(id);
  if (!rec) return { ok: false, reason: 'Recette introuvable' };
  const url = rec.video_url || rec.source_url;
  if (!url || !isSocialUrl(url)) return { ok: false, reason: "Cette recette ne vient pas d'une vidéo" };
  if (!aiKey()) return { ok: false, reason: 'Clé IA non configurée' };

  const c = await collect(url);
  if (!rec.image && c.thumb) {
    try {
      const image = await downloadImage(c.thumb);
      if (image) db.prepare('UPDATE recipes SET image = ? WHERE id = ?').run(image, id);
    } catch {}
  }
  const { auto, note } = await analyse(id, url, c);
  const video = rec.video_file ? true : await attachVideo(id, url);
  const fullNote = withVideoNote(note, video);
  if (!auto) return { ok: false, reason: fullNote };
  const title = db.prepare('SELECT title FROM recipes WHERE id = ?').get(id)?.title;
  return { ok: true, id, title, auto, video, note: fullNote };
}

// Import strict (utilisé par l'import d'URL) : ne crée la recette que si l'IA en trouve une
export async function importSocial(url) {
  const exists = db.prepare('SELECT id FROM recipes WHERE source_url = ?').get(url);
  if (exists) return { ok: false, reason: 'Déjà importée', id: exists.id };

  const c = await collect(url);
  if ((c.legend + c.transcript).trim().length < 30) {
    return { ok: false, reason: makeNote(c, 'Aucun texte exploitable (vidéo privée ou sans texte)') };
  }

  let r;
  try {
    r = await structureWithAI(buildPrompt(c));
  } catch (e) {
    return { ok: false, reason: e.message };
  }
  if (!isValidRecipe(r)) {
    return { ok: false, reason: makeNote(c, 'Pas de recette complète trouvée (ingrédients manquants)') };
  }

  let image = null;
  try {
    image = await downloadImage(c.thumb);
  } catch {}

  const { id } = insertBase(url, c, image);
  applyStructured(id, r, url);
  const video = await attachVideo(id, url);
  return { ok: true, id, title: r.title || c.caption, video, note: withVideoNote(makeNote(c), video) };
}
