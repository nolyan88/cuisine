import { db } from '../db.js';

// Tables propres à cette fonctionnalité (sans risque si elles existent déjà ailleurs)
db.exec(`
  CREATE TABLE IF NOT EXISTS pantry_items (
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    PRIMARY KEY (user_id, name)
  );
  CREATE TABLE IF NOT EXISTS shopping_list (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    qty REAL,
    unit TEXT NOT NULL DEFAULT '',
    aisle TEXT NOT NULL DEFAULT 'Divers',
    checked INTEGER NOT NULL DEFAULT 0
  );
`);

const norm = (s) => String(s || '').trim().toLowerCase();

export default async function shoppingRoutes(app) {
  const pre = { preHandler: app.requireUser };

  // Garde-manger
  app.get('/api/pantry', pre, async (req) =>
    db.prepare('SELECT name FROM pantry_items WHERE user_id = ?').all(req.user.id).map((r) => r.name)
  );

  app.post('/api/pantry', pre, async (req) => {
    const name = norm(req.body?.name);
    if (name) db.prepare('INSERT OR IGNORE INTO pantry_items (user_id, name) VALUES (?, ?)').run(req.user.id, name);
    return { ok: true };
  });

  // POST plutôt que DELETE : certains clients n'envoient pas de corps avec DELETE
  app.post('/api/pantry/remove', pre, async (req) => {
    db.prepare('DELETE FROM pantry_items WHERE user_id = ? AND name = ?').run(req.user.id, norm(req.body?.name));
    return { ok: true };
  });

  // Liste de courses
  app.get('/api/shopping', pre, async (req) =>
    db.prepare('SELECT * FROM shopping_list WHERE user_id = ? ORDER BY aisle, name').all(req.user.id)
  );

  // Ajoute les ingrédients manquants et fusionne les doublons (même nom + même unité)
  app.post('/api/shopping/add', pre, async (req) => {
    const items = req.body?.items || [];
    const find = db.prepare(
      'SELECT id, qty FROM shopping_list WHERE user_id = ? AND lower(name) = ? AND unit = ? AND checked = 0'
    );
    const upd = db.prepare('UPDATE shopping_list SET qty = ? WHERE id = ?');
    const ins = db.prepare(
      'INSERT INTO shopping_list (user_id, name, qty, unit, aisle) VALUES (?, ?, ?, ?, ?)'
    );
    let added = 0;
    for (const i of items) {
      const name = norm(i.name);
      if (!name) continue;
      const unit = i.unit || '';
      const qty = i.qty == null ? null : Number(i.qty);
      const row = find.get(req.user.id, name, unit);
      if (row) {
        if (row.qty != null && qty != null) upd.run(row.qty + qty, row.id);
      } else {
        ins.run(req.user.id, name, qty, unit, i.aisle || 'Divers');
      }
      added++;
    }
    return { ok: true, added };
  });

  app.put('/api/shopping/:id', pre, async (req) => {
    db.prepare('UPDATE shopping_list SET checked = ? WHERE id = ? AND user_id = ?').run(
      req.body?.checked ? 1 : 0, req.params.id, req.user.id
    );
    return { ok: true };
  });

  app.post('/api/shopping/clear-checked', pre, async (req) => {
    db.prepare('DELETE FROM shopping_list WHERE user_id = ? AND checked = 1').run(req.user.id);
    return { ok: true };
  });

  app.post('/api/shopping/clear', pre, async (req) => {
    db.prepare('DELETE FROM shopping_list WHERE user_id = ?').run(req.user.id);
    return { ok: true };
  });
}
