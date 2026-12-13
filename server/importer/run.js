import * as cheerio from 'cheerio';
import { db } from '../db.js';
import { isAllowed, getSitemapsFromRobots, USER_AGENT } from './robots.js';
import { parseRecipeFromHtml } from './parse.js';
import { downloadImage } from './images.js';
import { isSocialUrl, importSocial } from './social.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchText(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xml' },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

export async function importUrl(url, sourceName = null) {
  // Réseaux sociaux (TikTok, Instagram, YouTube) : légende + IA
  if (isSocialUrl(url)) return importSocial(url);

  if (!(await isAllowed(url))) return { ok: false, reason: 'Interdit par robots.txt' };
  const exists = db.prepare('SELECT id FROM recipes WHERE source_url = ?').get(url);
  if (exists) return { ok: false, reason: 'Déjà importée', id: exists.id };

  let html;
  try {
    html = await fetchText(url);
  } catch (e) {
    return { ok: false, reason: `Téléchargement impossible (${e.message})` };
  }
  const r = parseRecipeFromHtml(html, url);
  if (!r) return { ok: false, reason: 'Aucune recette détectée sur la page' };

  const image = await downloadImage(r.image);
  const name = sourceName || new URL(url).hostname.replace(/^www\./, '');

  const tx = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO recipes (title, description, image, source_url, source_name, category, diet, difficulty,
         prep_minutes, cook_minutes, servings, tags) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`
      )
      .run(r.title, r.description, image, url, name, r.category, r.diet, r.difficulty,
        r.prep_minutes, r.cook_minutes, r.servings, r.tags);
    const id = info.lastInsertRowid;
    const insIng = db.prepare('INSERT INTO ingredients (recipe_id, position, qty, unit, name, aisle) VALUES (?,?,?,?,?,?)');
    r.ingredients.forEach((i, n) => insIng.run(id, n, i.qty, i.unit, i.name, i.aisle));
    const insStep = db.prepare('INSERT INTO steps (recipe_id, position, text, timer_seconds) VALUES (?,?,?,?)');
    r.steps.forEach((s, n) => insStep.run(id, n, s.text, s.timer_seconds));
    return id;
  });
  return { ok: true, id: tx(), title: r.title };
}

async function collectSitemapUrls(sitemapUrl, depth = 0) {
  if (depth > 2) return [];
  const xml = await fetchText(sitemapUrl);
  const $ = cheerio.load(xml, { xmlMode: true });
  const subs = $('sitemap > loc').map((_, e) => $(e).text().trim()).get();
  const urls = $('url > loc').map((_, e) => $(e).text().trim()).get();
  for (const s of subs.slice(0, 10)) {
    try {
      urls.push(...(await collectSitemapUrls(s, depth + 1)));
    } catch {}
  }
  return urls;
}

export async function runSource(source) {
  const report = { imported: 0, skipped: 0, errors: 0, messages: [] };
  let urls = [];
  try {
    if (source.kind === 'sitemap') {
      let sm = source.url;
      if (!/\.xml(\.gz)?$/i.test(sm)) {
        const found = await getSitemapsFromRobots(new URL(sm).origin);
        if (found.length) sm = found[0];
      }
      urls = await collectSitemapUrls(sm);
    } else {
      urls = [source.url];
    }
  } catch (e) {
    report.errors++;
    report.messages.push(`Sitemap illisible : ${e.message}`);
    return report;
  }

  const known = new Set(db.prepare('SELECT source_url FROM recipes').all().map((r) => r.source_url));
  const candidates = urls.filter((u) => !known.has(u) && /recette|recipe/i.test(u));
  const pool = candidates.length ? candidates : urls.filter((u) => !known.has(u));

  for (const url of pool) {
    if (report.imported >= source.max_per_run) break;
    const res = await importUrl(url, source.name);
    if (res.ok) report.imported++;
    else if (/robots|Déjà/.test(res.reason)) report.skipped++;
    else {
      report.errors++;
      if (report.messages.length < 5) report.messages.push(`${url} : ${res.reason}`);
    }
    await sleep(1500); // politesse envers le site source
  }
  db.prepare('UPDATE sources SET last_run = CURRENT_TIMESTAMP WHERE id = ?').run(source.id);
  return report;
}

export async function runAllSources() {
  const out = [];
  for (const s of db.prepare('SELECT * FROM sources WHERE enabled = 1').all()) {
    out.push({ source: s.name, ...(await runSource(s)) });
  }
  return out;
}
