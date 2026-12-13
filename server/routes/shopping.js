export default async function shoppingRoutes(app) {
  const db = app.db;
  const uid = (req) => req.session?.user?.id ?? req.user?.id ?? 1;
  const norm = (s) => String(s || '').trim().toLowerCase();

  // Garde-manger
  app.get('/api/pantry', async (req) =>
    db.prepare('SELECT name FROM pantry WHERE user_id = ?').all(uid(req)).map((r) => r.name)
  );

  app.post('/api/pantry', async (req) => {
    const name = norm(req.body?.name);
    if (!name) return { ok: false };
    db.prepare('INSERT OR IGNORE INTO pantry (user_id, name) VALUES (?, ?)').run(uid(req), name);
    return { ok: true };
  });

  app.delete('/api/pantry', async (req) => {
    db.prepare('DELETE FROM pantry WHERE user_id = ? AND name = ?').run(uid(req), norm(req.body?.name));
    return { ok: true };
  });

  // Liste de courses
  app.get('/api/shopping', async (req) =>
    db.prepare('SELECT * FROM shopping_items WHERE user_id = ? ORDER BY aisle, name').all(uid(req))
  );

  // Ajoute les ingrédients manquants, fusionne les doublons (même nom + même unité)
  app.post('/api/shopping/add', async (req) => {
    const items = req.body?.items || [];
    const find = db.prepare(
      'SELECT id, qty FROM shopping_items WHERE user_id = ? AND lower(name) = ? AND IFNULL(unit, \'\') = ? AND checked = 0'
    );
    const upd = db.prepare('UPDATE shopping_items SET qty = ? WHERE id = ?');
    const ins = db.prepare(
      'INSERT INTO shopping_items (user_id, name, qty, unit, aisle, checked) VALUES (?, ?, ?, ?, ?, 0)'
    );
    let added = 0;
    for (const i of items) {
      const name = norm(i.name);
      if (!name) continue;
      const unit = i.unit || '';
      const row = find.get(uid(req), name, unit);
      if (row && row.qty != null && i.qty != null) upd.run(row.qty + i.qty, row.id);
      else if (!row) ins.run(uid(req), name, i.qty ?? null, unit, i.aisle || 'Divers');
      added++;
    }
    return { ok: true, added };
  });

  app.put('/api/shopping/:id', async (req) => {
    db.prepare('UPDATE shopping_items SET checked = ? WHERE id = ? AND user_id = ?').run(
      req.body?.checked ? 1 : 0, req.params.id, uid(req)
    );
    return { ok: true };
  });

  app.delete('/api/shopping/checked', async (req) => {
    db.prepare('DELETE FROM shopping_items WHERE user_id = ? AND checked = 1').run(uid(req));
    return { ok: true };
  });

  app.delete('/api/shopping', async (req) => {
    db.prepare('DELETE FROM shopping_items WHERE user_id = ?').run(uid(req));
    return { ok: true };
  });
}
