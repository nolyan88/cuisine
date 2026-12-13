import { db, getSetting, setSetting } from '../db.js';
import { importUrl, runSource, runAllSources } from '../importer/run.js';
import { saveSocialLink, isSocialUrl } from './social.js';

const DEFAULT_BASE = 'https://api.mammouth.ai/v1';
const DEFAULT_MODEL = 'gpt-4.1';

function aiState() {
  return {
    configured: !!(getSetting('ai_key', '') || process.env.AI_API_KEY),
    base_url: getSetting('ai_base_url', '') || DEFAULT_BASE,
    model: getSetting('ai_model', '') || DEFAULT_MODEL,
  };
}

export default async function adminRoutes(app) {
  const admin = { preHandler: app.requireAdmin };

  app.get('/api/admin/sources', admin, async () => db.prepare('SELECT * FROM sources ORDER BY id').all());

  app.post('/api/admin/sources', admin, async (req, reply) => {
    const b = req.body || {};
    if (!b.name || !b.url) return reply.code(400).send({ error: 'Nom et URL requis' });
    try {
      new URL(b.url);
    } catch {
      return reply.code(400).send({ error: 'URL invalide' });
    }
    const info = db
      .prepare('INSERT INTO sources (name, url, kind, enabled, max_per_run) VALUES (?,?,?,?,?)')
      .run(b.name, b.url, b.kind === 'page' ? 'page' : 'sitemap', b.enabled === 0 ? 0 : 1, Number(b.max_per_run) || 20);
    return db.prepare('SELECT * FROM sources WHERE id = ?').get(info.lastInsertRowid);
  });

  app.put('/api/admin/sources/:id', admin, async (req) => {
    const b = req.body || {};
    db.prepare('UPDATE sources SET name = ?, url = ?, kind = ?, enabled = ?, max_per_run = ? WHERE id = ?').run(
      b.name, b.url, b.kind === 'page' ? 'page' : 'sitemap', b.enabled ? 1 : 0, Number(b.max_per_run) || 20, Number(req.params.id)
    );
    return db.prepare('SELECT * FROM sources WHERE id = ?').get(Number(req.params.id));
  });

  app.delete('/api/admin/sources/:id', admin, async (req) => {
    db.prepare('DELETE FROM sources WHERE id = ?').run(Number(req.params.id));
    return { ok: true };
  });

  // Import d'une seule URL (site de recettes, TikTok, Instagram, YouTube)
  app.post('/api/admin/import-url', admin, async (req, reply) => {
    const { url } = req.body || {};
    if (!url) return reply.code(400).send({ error: 'URL requise' });
    return importUrl(String(url).trim());
  });

  // Enregistrer un lien TikTok / Instagram / YouTube sans IA
  // (titre, légende, miniature et lien ; ingrédients et étapes à saisir à la main)
  app.post('/api/admin/save-link', admin, async (req, reply) => {
    const url = String(req.body?.url || '').trim();
    if (!url) return reply.code(400).send({ error: 'URL requise' });
    try {
      new URL(url);
    } catch {
      return reply.code(400).send({ error: 'URL invalide' });
    }
    if (!isSocialUrl(url)) {
      return reply.code(400).send({ error: 'Seuls les liens TikTok, Instagram et YouTube sont acceptés' });
    }
    try {
      return await saveSocialLink(url);
    } catch (e) {
      return { ok: false, reason: e.message };
    }
  });

  // Lancer une source maintenant (ou toutes)
  app.post('/api/admin/sources/:id/run', admin, async (req, reply) => {
    const s = db.prepare('SELECT * FROM sources WHERE id = ?').get(Number(req.params.id));
    if (!s) return reply.code(404).send({ error: 'Source introuvable' });
    return runSource(s);
  });
  app.post('/api/admin/run-all', admin, async () => runAllSources());

  // Réglages (fréquence de mise à jour automatique)
  app.get('/api/admin/settings', admin, async () => ({
    auto_import_hours: Number(getSetting('auto_import_hours', '0')),
  }));
  app.put('/api/admin/settings', admin, async (req) => {
    const h = Math.max(0, Number(req.body?.auto_import_hours) || 0);
    setSetting('auto_import_hours', h);
    return { auto_import_hours: h };
  });

  // Réglages IA (la clé n'est jamais renvoyée au navigateur)
  app.get('/api/admin/ai', admin, async () => aiState());
  app.put('/api/admin/ai', admin, async (req, reply) => {
    const b = req.body || {};
    if (typeof b.key === 'string' && b.key.trim()) setSetting('ai_key', b.key.trim());
    if (typeof b.model === 'string' && b.model.trim()) setSetting('ai_model', b.model.trim());
    if (typeof b.base_url === 'string' && b.base_url.trim()) {
      try {
        new URL(b.base_url.trim());
      } catch {
        return reply.code(400).send({ error: 'Adresse de l’API invalide' });
      }
      setSetting('ai_base_url', b.base_url.trim());
    }
    return aiState();
  });
}
