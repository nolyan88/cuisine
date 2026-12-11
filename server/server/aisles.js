export const AISLES = [
  'Fruits et légumes',
  'Boucherie et poissonnerie',
  'Crèmerie',
  'Épicerie',
  'Boulangerie et pâtisserie',
  'Surgelés',
  'Boissons',
  'Divers',
];

const RULES = [
  ['Fruits et légumes', ['oignon', 'ail', 'échalote', 'carotte', 'pomme de terre', 'tomate', 'courgette', 'aubergine', 'poivron', 'champignon', 'salade', 'épinard', 'citron', 'pomme', 'poire', 'banane', 'persil', 'basilic', 'coriandre', 'ciboulette', 'thym', 'romarin', 'poireau', 'chou', 'potiron', 'courge', 'concombre', 'avocat', 'orange', 'fraise', 'gingembre', 'céleri']],
  ['Boucherie et poissonnerie', ['poulet', 'boeuf', 'bœuf', 'porc', 'veau', 'agneau', 'jambon', 'lardon', 'saucisse', 'steak', 'viande', 'saumon', 'thon', 'cabillaud', 'crevette', 'poisson', 'dinde', 'canard', 'bacon']],
  ['Crèmerie', ['lait', 'beurre', 'crème', 'fromage', 'yaourt', 'oeuf', 'œuf', 'mozzarella', 'parmesan', 'gruyère', 'emmental', 'mascarpone', 'ricotta', 'chèvre']],
  ['Boulangerie et pâtisserie', ['pain', 'baguette', 'brioche', 'levure', 'pâte feuilletée', 'pâte brisée', 'chocolat', 'vanille']],
  ['Surgelés', ['surgelé', 'glace']],
  ['Boissons', ['vin', 'bière', 'jus', 'eau', 'rhum', 'cidre']],
  ['Épicerie', ['farine', 'sucre', 'sel', 'poivre', 'huile', 'vinaigre', 'riz', 'pâtes', 'spaghetti', 'semoule', 'lentille', 'pois chiche', 'haricot', 'conserve', 'moutarde', 'miel', 'épice', 'cumin', 'paprika', 'curry', 'cannelle', 'bouillon', 'concentré', 'sauce', 'amande', 'noix', 'noisette', 'maïzena', 'fécule', 'cacao']],
];

export function guessAisle(name = '') {
  const n = name.toLowerCase();
  for (const [aisle, words] of RULES) {
    if (words.some((w) => n.includes(w))) return aisle;
  }
  return 'Divers';
}
