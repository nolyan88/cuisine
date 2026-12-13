import { db, getSetting } from '../db.js';
import { downloadImage } from './images.js';
import { guessAisle } from '../aisles.js';

const UA = 'Mozilla/5.0 (compatible; CuisineBot/1.0)';
const DEFAULT_BASE = 'https://api.mammouth.ai/v1';
const DEFAULT_MODEL = 'gpt-4.1';

export function isSocialUrl(url) {
  try {
    const h = new URL(url).hostname.replace(/^www\./, '').replace(/^m\./, '');
    return /(^|\.)(tiktok\.com|vm\.tiktok\.com|instagram\.com|youtube\.com|youtu\.be)$/.test(h);
  } catch {
    return false;
  }
}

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

const PROMPT = `Tu extrais une recette de cuisine à partir du texte d'une publication de réseau social (légende, hashtags).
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
Règles : n'invente RIEN. Si le texte ne contient pas assez d'informations pour une vraie recette (ingrédients ET étapes ou au moins les ingrédients), renvoie {"is_recipe": false}.
qty est un nombre ou null, unit une chaîne courte ("g", "ml", "c. à soupe", "" ...). timer_seconds uniquement si une durée explicite figure dans l'étape, sinon null. Écris en français.`;

async function structureWithAI(text) {
  const key = getSetting('ai_key', '') || process.env.AI_API_KEY || '';
  if (!key) throw new Error('Clé API IA manquante (à saisir dans Import → Réglages IA)');
  const base = (getSetting('ai_base_url', '') || DEFAULT_BASE).replace(/\/+$/, '');
  const model = getSetting('ai_model', '') || DEFAULT_MODEL;

  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      temperature: 0,
      max_tokens: 2000,
      messages: [
        { role: 'system', content: PROMPT },
        { role: 'user', content: text },
      ],
    }),
    signal: AbortSignal.timeout(60000),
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

// Enregistre le lien (titre, légende, miniature). Si une clé IA est configurée,
// tente ensuite de créer automatiquement les ingrédients et les étapes.
export async function saveSocialLink(url) {
  const exists = db.prepare('SELECT id FROM recipes WHERE source_url = ?').get(url);
  if (exists) return { ok: false, reason: 'Déjà enregistrée', id: exists.id };

  let info = null;
  try {
    info = await fetchOembed(url);
  } catch {}
  const meta = await fetchMeta(url);

  const caption = info?.title || meta?.title || '';
  const author = info?.author_name || '';
  const description = meta?.description || '';
  const thumb = info?.thumbnail_url || meta?.thumbnail_url || null;

  let image = null;
  try {
    image = await downloadImage(thumb);
  } catch {}

  const sourceName = sourceNameFor(url, author);
  const baseName = sourceName.split(' · ')[0];
  const title = (caption.split('\n')[0] || `Vidéo ${baseName}`).slice(0, 120);
  const fullText = [caption, description].filter((t, i, a) => t && a.indexOf(t) === i).join('\n\n');

  const ins = db
    .prepare(
      `INSERT INTO recipes (title, description, image, source_url, source_name, category, diet, difficulty,
       prep_minutes, cook_minutes, servings, tags, video_url) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
    )
    .run(title, fullText.slice(0, 2000), image, url, sourceName, '', '', 'moyen', 0, 0, 4, 'vidéo', url);
  const id = ins.lastInsertRowid;

  // Étape automatique : ingrédients et étapes via l'IA (sans bloquer l'enregistrement du lien)
  let auto = false;
  let note = '';
  const hasKey = !!(getSetting('ai_key', '') || process.env.AI_API_KEY);
  if (!hasKey) {
    note = 'Clé IA non configurée : ingrédients à saisir à la main';
  } else if (fullText.length < 30) {
    note = 'Légende trop courte : ingrédients à saisir à la main';
  } else {
    try {
      const r = await structureWithAI(`Auteur : ${author}\n\nTexte de la publication :\n${fullText}`);
      if (r?.is_recipe && Array.isArray(r.ingredients) && r.ingredients.length > 0) {
        applyStructured(id, r, url);
        auto = true;
      } else {
        note = "La légende ne contient pas de recette : ingrédients à saisir à la main";
      }
    } catch (e) {
      note = `IA indisponible (${e.message}) : ingrédients à saisir à la main`;
    }
  }

  const finalTitle = db.prepare('SELECT title FROM recipes WHERE id = ?').get(id)?.title || title;
  return { ok: true, id, title: finalTitle, auto, note };
}

export async function importSocial(url) {
  const exists = db.prepare('SELECT id FROM recipes WHERE source_url = ?').get(url);
  if (exists) return { ok: false, reason: 'Déjà importée', id: exists.id };

  let info = null;
  try {
    info = await fetchOembed(url);
  } catch {}
  const meta = await fetchMeta(url);

  const title = info?.title || meta?.title || '';
  const author = info?.author_name || '';
  const description = meta?.description || '';
  // La légende TikTok est dans oEmbed.title ; og:description la complète parfois
  const text = [title, description].filter(Boolean).join('\n\n').trim();
  if (text.length < 30) {
    return { ok: false, reason: 'Aucune légende exploitable (vidéo privée ou sans texte)' };
  }

  let r;
  try {
    r = await structureWithAI(`Auteur : ${author}\n\nTexte de la publication :\n${text}`);
  } catch (e) {
    return { ok: false, reason: e.message };
  }
  if (!r?.is_recipe || !Array.isArray(r.ingredients) || r.ingredients.length === 0) {
    return { ok: false, reason: 'La légende ne contient pas de recette complète (ingrédients manquants)' };
  }

  const thumb = info?.thumbnail_url || meta?.thumbnail_url || null;
  let image = null;
  try {
    image = await downloadImage(thumb);
  } catch {}

  const sourceName = sourceNameFor(url, author);
  const steps = Array.isArray(r.steps) && r.steps.length
    ? r.steps
    : [{ text: `Voir la vidéo d'origine : ${url}`, timer_seconds: null }];

  const tx = db.transaction(() => {
    const ins = db
      .prepare(
        `INSERT INTO recipes (title, description, image, source_url, source_name, category, diet, difficulty,
         prep_minutes, cook_minutes, servings, tags, video_url) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
      )
      .run(
        String(r.title || title || 'Recette ' + sourceName).slice(0, 200),
        String(r.description || '').slice(0, 500),
        image,
        url,
        sourceName,
        r.category || '',
        r.diet || '',
        ['facile', 'moyen', 'difficile'].includes(r.difficulty) ? r.difficulty : 'moyen',
        Number(r.prep_minutes) || 0,
        Number(r.cook_minutes) || 0,
        Number(r.servings) || 4,
        String(r.tags || ''),
        url
      );
    const id = ins.lastInsertRowid;
    const insIng = db.prepare('INSERT INTO ingredients (recipe_id, position, qty, unit, name, aisle) VALUES (?,?,?,?,?,?)');
    r.ingredients.forEach((i, n) => {
      if (!i?.name) return;
      const qty = i.qty === '' || i.qty == null || isNaN(Number(i.qty)) ? null : Number(i.qty);
      insIng.run(id, n, qty, i.unit || '', String(i.name), guessAisle(String(i.name)));
    });
    const insStep = db.prepare('INSERT INTO steps (recipe_id, position, text, timer_seconds) VALUES (?,?,?,?)');
    steps.forEach((s, n) => {
      if (!s?.text) return;
      insStep.run(id, n, String(s.text), s.timer_seconds ? Number(s.timer_seconds) : null);
    });
    return id;
  });

  return { ok: true, id: tx(), title: r.title || title };
}
