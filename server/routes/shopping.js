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

// Retire les accents pour comparer les mots-clés
const plain = (s) =>
  norm(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Rayons : le premier qui contient un mot-clé gagne
const AISLES = [
  ['Fruits & légumes', [
    'tomate', 'oignon', 'ail', 'echalote', 'carotte', 'pomme de terre', 'patate', 'courgette',
    'aubergine', 'poivron', 'salade', 'laitue', 'epinard', 'champignon', 'concombre', 'poireau',
    'chou', 'brocoli', 'haricot vert', 'petit pois', 'celeri', 'radis', 'navet', 'betterave',
    'avocat', 'citron', 'orange', 'pomme', 'poire', 'banane', 'fraise', 'framboise', 'cerise',
    'peche', 'abricot', 'raisin', 'mangue', 'ananas', 'kiwi', 'melon', 'pasteque', 'gingembre',
    'persil', 'basilic', 'coriandre', 'menthe', 'ciboulette', 'thym', 'romarin', 'aneth',
    'legume', 'fruit', 'herbe',
  ]],
  ['Boucherie & poissons', [
    'poulet', 'boeuf', 'veau', 'porc', 'agneau', 'dinde', 'canard', 'steak', 'viande', 'hache',
    'lardon', 'jambon', 'saucisse', 'saucisson', 'chorizo', 'bacon', 'poitrine', 'cotelette',
    'escalope', 'filet', 'saumon', 'thon', 'cabillaud', 'poisson', 'crevette', 'moule',
    'calamar', 'sardine', 'merlu', 'colin', 'lotte',
  ]],
  ['Crèmerie', [
    'lait', 'creme', 'beurre', 'yaourt', 'yogourt', 'fromage', 'emmental', 'gruyere', 'parmesan',
    'mozzarella', 'chevre', 'comte', 'raclette', 'camembert', 'feta', 'ricotta', 'mascarpone',
    'oeuf', 'faisselle', 'skyr',
  ]],
  ['Boulangerie', [
    'pain', 'baguette', 'brioche', 'croissant', 'tortilla', 'wrap', 'pita', 'burger bun',
    'pate feuilletee', 'pate brisee', 'pate sablee', 'pate a pizza',
  ]],
  ['Épicerie salée', [
    'pate', 'spaghetti', 'tagliatelle', 'penne', 'macaroni', 'riz', 'semoule', 'ble', 'quinoa',
    'lentille', 'pois chiche', 'haricot rouge', 'haricot blanc', 'conserve', 'coulis',
    'concentre', 'bouillon', 'fond de', 'huile', 'vinaigre', 'moutarde', 'ketchup', 'mayonnaise',
    'sauce', 'sel', 'poivre', 'epice', 'paprika', 'cumin', 'curcuma', 'curry', 'cannelle',
    'muscade', 'piment', 'origan', 'herbes de provence', 'laurier', 'cornichon', 'olive',
    'capre', 'soja', 'nouille', 'chapelure', 'noix de coco', 'lait de coco',
  ]],
  ['Épicerie sucrée', [
    'farine', 'sucre', 'cassonade', 'miel', 'sirop', 'chocolat', 'cacao', 'levure', 'vanille',
    'amande', 'noisette', 'noix', 'pistache', 'cacahuete', 'confiture', 'nutella', 'biscuit',
    'speculoos', 'maizena', 'fecule', 'gelatine', 'pepite', 'cereale', 'flocon', 'avoine',
  ]],
  ['Boissons', [
    'eau', 'jus', 'soda', 'biere', 'vin', 'cafe', 'the ', 'infusion', 'limonade', 'rhum',
    'whisky', 'cidre', 'champagne', 'sirop de',
  ]],
  ['Surgelés', ['surgele', 'glace', 'sorbet', 'congele']],
  ['Hygiène & maison', [
    'papier', 'essuie', 'sac ', 'film', 'aluminium', 'lessive', 'liquide vaisselle', 'savon',
    'eponge', 'shampoing', 'dentifrice',
  ]],
];

function guessAisle(name) {
  const n = ' ' + plain(name) + ' ';
  for (const [aisle, words] of AISLES) {
    for (const w of words) {
      if (n.includes(w)) return aisle;
    }
  }
  return 'Divers';
}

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
  const addHandler = async (req) => {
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
      let qty = null;
      if (i.qty != null && i.qty !== '') {
        const n = Number(String(i.qty).replace(',', '.'));
        qty = Number.isFinite(n) ? n : null;
      }
      const row = find.get(req.user.id, name, unit);
      if (row) {
        if (row.qty != null && qty != null) upd.run(row.qty + qty, row.id);
      } else {
        ins.run(req.user.id, name, qty, unit, i.aisle || guessAisle(name));
      }
      added++;
    }
    return { ok: true, added };
  };
  app.post('/api/shopping/add', pre, addHandler);
  app.post('/api/shopping', pre, addHandler);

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
