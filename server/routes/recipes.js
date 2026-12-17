import fs from 'node:fs';
import path from 'node:path';
import { db, DATA_DIR } from '../db.js';
import { guessAisle } from '../aisles.js';

function loadRecipe(id, userId) {
  const r = db.prepare('SELECT * FROM recipes WHERE id = ?').get(id);
  if (!r) return null;
  r.ingredients = db.prepare('SELECT * FROM ingredients WHERE recipe_id = ? ORDER BY position').all(id);
  r.steps = db.prepare('SELECT * FROM steps WHERE recipe_id = ? ORDER BY position').all(id);
  r.is_favorite = userId
    ? !!db.prepare('SELECT 1 FROM favorites WHERE user_id = ? AND recipe_id = ?').get(userId, id)
    : false;
  return r;
}

function saveContent(recipeId, ingredients = [], steps = []) {
  db.prepare('DELETE FROM ingredients WHERE recipe_id = ?').run(recipeId);
  db.prepare('DELETE FROM steps WHERE recipe_id = ?').run(recipeId);
  const insIng = db.prepare(
    'INSERT INTO ingredients (recipe_id, position, qty, unit, name, aisle) VALUES (?, ?, ?, ?, ?, ?)'
  );
  ingredients.forEach((i, idx) => {
    if (!i.name) return;
    insIng.run(recipeId, idx, i.qty === '' || i.qty == null ? null : Number(i.qty), i.unit || '', i.name, i.aisle || guessAisle(i.name));
  });
  const insStep = db.prepare('INSERT INTO steps (recipe_id, position, text, timer_seconds) VALUES (?, ?, ?, ?)');
  steps.forEach((s, idx) => {
    if (!s.text) return;
    insStep.run(recipeId, idx, s.text, s.timer_seconds ? Number(s.timer_seconds) : null);
  });
}

export default async function recipesRoutes(app) {
  // Liste avec filtres : q, category, diet, difficulty, maxTime, favorites
  app.get('/api/recipes', { preHandler: app.requireUser }, async (req) => {
    const { q, category, diet, difficulty, maxTime, favorites } = req.query;
    const where = [];
    const params = [];
    if (q) {
      where.push('(r.title LIKE ? OR r.tags LIKE ?)');
      params.push(`%${q}%`, `%${q}%`);
    }
    if (category) { where.push('r.category = ?'); params.push(category); }
    if (diet) { where.push('r.diet = ?'); params.push(diet); }
    if (difficulty) { where.push('r.difficulty = ?'); params.push(difficulty); }
    if (maxTime) { where.push('(r.prep_minutes + r.cook_minutes) <= ?'); params.push(Number(maxTime)); }
    if (favorites === '1') {
      where.push('r.id IN (SELECT recipe_id FROM favorites WHERE user_id = ?)');
      params.push(req.user.id);
    }
    const sql = `SELECT r.id, r.title, r.image, r.category, r.diet, r.difficulty,
                 r.prep_minutes, r.cook_minutes, r.servings,
                 EXISTS(SELECT 1 FROM favorites f WHERE f.user_id = ? AND f.recipe_id = r.id) AS is_favorite
                 FROM recipes r ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
                 ORDER BY r.created_at DESC LIMIT 200`;
    return db.prepare(sql).all(req.user.id, ...params);
  });

  app.get('/api/filters', { preHandler: app.requireUser }, async () => ({
    categories: db.prepare("SELECT DISTINCT category AS v FROM recipes WHERE category IS NOT NULL AND category != '' ORDER BY 1").all().map((x) => x.v),
    diets: db.prepare("SELECT DISTINCT diet AS v FROM recipes WHERE diet IS NOT NULL AND diet != '' ORDER BY 1").all().map((x) => x.v),
  }));

  app.get('/api/recipes/:id', { preHandler: app.requireUser }, async (req, reply) => {
    const r = loadRecipe(Number(req.params.id), req.user.id);
    return r || reply.code(404).send({ error: 'Recette introuvable' });
  });

  // Création manuelle (admin)
  app.post('/api/recipes', { preHandler: app.requireAdmin }, async (req, reply) => {
    const b = req.body || {};
    if (!b.title) return reply.code(400).send({ error: 'Titre requis' });
    const info = db
      .prepare(
        `INSERT INTO recipes (title, description, image, category, diet, difficulty, prep_minutes, cook_minutes, servings, tags)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(b.title, b.description || '', b.image || null, b.category || '', b.diet || '', b.difficulty || 'moyen',
        Number(b.prep_minutes) || 0, Number(b.cook_minutes) || 0, Number(b.servings) || 4, b.tags || '');
    saveContent(info.lastInsertRowid, b.ingredients, b.steps);
    return loadRecipe(info.lastInsertRowid, req.user.id);
  });

  // Édition complète (admin)
  app.put('/api/recipes/:id', { preHandler: app.requireAdmin }, async (req, reply) => {
    const id = Number(req.params.id);
    const b = req.body || {};
    if (!db.prepare('SELECT 1 FROM recipes WHERE id = ?').get(id))
      return reply.code(404).send({ error: 'Recette introuvable' });
    db.prepare(
      `UPDATE recipes SET title = ?, description = ?, image = ?, category = ?, diet = ?, difficulty = ?,
       prep_minutes = ?, cook_minutes = ?, servings = ?, tags = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
    ).run(b.title, b.description || '', b.image || null, b.category || '', b.diet || '', b.difficulty || 'moyen',
      Number(b.prep_minutes) || 0, Number(b.cook_minutes) || 0, Number(b.servings) || 4, b.tags || '', id);
    saveContent(id, b.ingredients, b.steps);
    return loadRecipe(id, req.user.id);
  });

  // Édition du contenu seul (ingrédients + étapes), sans toucher au reste de la fiche
  app.put('/api/recipes/:id/content', { preHandler: app.requireAdmin }, async (req, reply) => {
    const id = Number(req.params.id);
    if (!db.prepare('SELECT 1 FROM recipes WHERE id = ?').get(id))
      return reply.code(404).send({ error: 'Recette introuvable' });
    const b = req.body || {};
    saveContent(id, b.ingredients, b.steps);
    db.prepare('UPDATE recipes SET updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(id);
    return loadRecipe(id, req.user.id);
  });

  // Suppression (admin) : efface aussi le contenu, les favoris et la vidéo locale
  app.delete('/api/recipes/:id', { preHandler: app.requireAdmin }, async (req, reply) => {
    const id = Number(req.params.id);
    const row = db.prepare('SELECT video_file FROM recipes WHERE id = ?').get(id);
    if (!row) return reply.code(404).send({ error: 'Recette introuvable' });
    const remove = db.transaction(() => {
      db.prepare('DELETE FROM ingredients WHERE recipe_id = ?').run(id);
      db.prepare('DELETE FROM steps WHERE recipe_id = ?').run(id);
      db.prepare('DELETE FROM favorites WHERE recipe_id = ?').run(id);
      db.prepare('DELETE FROM recipes WHERE id = ?').run(id);
    });
    remove();
    if (row.video_file) {
      // path.basename : on ne supprime jamais en dehors de /data/videos
      fs.promises
        .unlink(path.join(DATA_DIR, 'videos', path.basename(row.video_file)))
        .catch(() => {});
    }
    return { ok: true };
  });

  // Favoris par utilisateur
  app.post('/api/recipes/:id/favorite', { preHandler: app.requireUser }, async (req) => {
    const id = Number(req.params.id);
    const has = db.prepare('SELECT 1 FROM favorites WHERE user_id = ? AND recipe_id = ?').get(req.user.id, id);
    if (has) db.prepare('DELETE FROM favorites WHERE user_id = ? AND recipe_id = ?').run(req.user.id, id);
    else db.prepare('INSERT INTO favorites (user_id, recipe_id) VALUES (?, ?)').run(req.user.id, id);
    return { is_favorite: !has };
  });
}
