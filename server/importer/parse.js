import * as cheerio from 'cheerio';
import { guessAisle } from '../aisles.js';

const FRACTIONS = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };
const UNITS = ['kg', 'g', 'mg', 'l', 'cl', 'ml', 'dl', 'c. à soupe', 'c. à café', 'cuillères à soupe', 'cuillère à soupe', 'cuillères à café', 'cuillère à café', 'cs', 'cc', 'càs', 'càc', 'pincée', 'pincées', 'verre', 'verres', 'tasse', 'tasses', 'sachet', 'sachets', 'gousse', 'gousses', 'tranche', 'tranches', 'botte', 'bottes', 'boîte', 'boîtes', 'brin', 'brins', 'feuille', 'feuilles', 'noix', 'cup', 'cups', 'tbsp', 'tsp', 'oz', 'lb'];

export function parseIsoDuration(d) {
  if (!d || typeof d !== 'string') return 0;
  const m = d.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i);
  if (!m) return 0;
  return (Number(m[1]) || 0) * 1440 + (Number(m[2]) || 0) * 60 + (Number(m[3]) || 0);
}

export function parseIngredient(text) {
  let s = String(text).replace(/\s+/g, ' ').trim();
  let qty = null;
  for (const [ch, v] of Object.entries(FRACTIONS)) {
    s = s.replace(ch, ` ${v} `).trim();
  }
  const m = s.match(/^(\d+(?:[.,]\d+)?)(?:\s*\/\s*(\d+))?(?:\s*(?:à|-)\s*\d+(?:[.,]\d+)?)?\s*(.*)$/);
  let rest = s;
  if (m) {
    qty = m[2] ? Number(m[1]) / Number(m[2]) : Number(m[1].replace(',', '.'));
    rest = m[3];
  }
  let unit = '';
  const lower = rest.toLowerCase();
  for (const u of [...UNITS].sort((a, b) => b.length - a.length)) {
    if (lower.startsWith(u + ' ') || lower === u) {
      unit = u;
      rest = rest.slice(u.length).trim();
      break;
    }
  }
  rest = rest.replace(/^(de |d'|d’|du |des |de la )/i, '').trim();
  return { qty, unit, name: rest || s, aisle: guessAisle(rest || s) };
}

// Détecte un temps dans le texte d'une étape ("pendant 20 minutes", "1h30")
export function detectTimer(text) {
  const t = text.toLowerCase();
  let m = t.match(/(\d+)\s*h\s*(\d+)?/);
  if (m && /(cuire|cuisson|repos|reposer|four|mijoter|laisser|pendant|attendre|lever|pousser|refroidir|mariner)/.test(t))
    return (Number(m[1]) * 60 + (Number(m[2]) || 0)) * 60;
  m = t.match(/(\d+)(?:\s*(?:à|-)\s*(\d+))?\s*(?:min(?:ute)?s?)\b/);
  if (m) return Number(m[2] || m[1]) * 60;
  m = t.match(/(\d+)\s*(?:secondes?|sec)\b/);
  if (m) return Number(m[1]);
  return null;
}

function toArray(x) {
  return x == null ? [] : Array.isArray(x) ? x : [x];
}

function findRecipeNode(node) {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const r = findRecipeNode(n);
      if (r) return r;
    }
    return null;
  }
  const type = toArray(node['@type']);
  if (type.includes('Recipe')) return node;
  if (node['@graph']) return findRecipeNode(node['@graph']);
  return null;
}

function flattenInstructions(ins) {
  const out = [];
  for (const i of toArray(ins)) {
    if (typeof i === 'string') {
      i.split(/\n+/).forEach((l) => l.trim() && out.push(l.trim()));
    } else if (i && i['@type'] === 'HowToSection') {
      out.push(...flattenInstructions(i.itemListElement));
    } else if (i && (i.text || i.name)) {
      out.push(String(i.text || i.name).trim());
    }
  }
  return out;
}

function guessCategory(r) {
  const c = toArray(r.recipeCategory).join(' ').toLowerCase();
  const t = (r.name || '').toLowerCase();
  const all = c + ' ' + t;
  if (/gâteau|gateau|tarte|dessert|cookie|crumble|mousse|cake|brownie|flan|biscuit|crêpe/.test(all)) return 'Gâteau et dessert';
  if (/pain|brioche|focaccia|baguette|viennoiserie|pâte à pizza/.test(all)) return 'Pain et brioche';
  if (/entrée|salade|soupe|velouté/.test(all)) return 'Entrée';
  if (/apéro|apéritif|tapas/.test(all)) return 'Apéritif';
  if (/sauce|condiment/.test(all)) return 'Sauce';
  return 'Plat principal';
}

function guessDiet(r, ingredients) {
  const text = (toArray(r.keywords).join(' ') + ' ' + toArray(r.recipeCategory).join(' ') + ' ' + (r.name || '')).toLowerCase();
  if (/végétarien|vegetarien|végétalien|vegan|végétal/.test(text)) return 'Végétal';
  const meat = /poulet|boeuf|bœuf|porc|veau|agneau|jambon|lardon|saucisse|viande|saumon|thon|cabillaud|crevette|poisson|dinde|canard|bacon/;
  if (ingredients.length && !ingredients.some((i) => meat.test(i.name.toLowerCase()))) return 'Végétal';
  return '';
}

function guessDifficulty(totalMin, nbSteps, nbIng) {
  const score = totalMin / 30 + nbSteps / 6 + nbIng / 10;
  return score < 2 ? 'facile' : score < 4 ? 'moyen' : 'difficile';
}

export function parseRecipeFromHtml(html, url) {
  const $ = cheerio.load(html);
  let node = null;
  $('script[type="application/ld+json"]').each((_, el) => {
    if (node) return;
    try {
      node = findRecipeNode(JSON.parse($(el).contents().text()));
    } catch {}
  });
  if (!node) return null;

  const ingredients = toArray(node.recipeIngredient).map(parseIngredient);
  const stepTexts = flattenInstructions(node.recipeInstructions);
  const steps = stepTexts.map((text) => ({ text, timer_seconds: detectTimer(text) }));
  if (!node.name || !ingredients.length || !steps.length) return null;

  const prep = parseIsoDuration(node.prepTime);
  let cook = parseIsoDuration(node.cookTime);
  const total = parseIsoDuration(node.totalTime);
  if (!cook && total > prep) cook = total - prep;

  let image = node.image;
  if (Array.isArray(image)) image = image[0];
  if (image && typeof image === 'object') image = image.url;

  const yieldRaw = toArray(node.recipeYield)[0];
  const servings = Number(String(yieldRaw || '').match(/\d+/)?.[0]) || 4;

  return {
    title: String(node.name).trim(),
    description: String(node.description || '').replace(/<[^>]+>/g, '').trim().slice(0, 600),
    image: image ? new URL(image, url).href : null,
    category: guessCategory(node),
    diet: guessDiet(node, ingredients),
    difficulty: guessDifficulty(prep + cook, steps.length, ingredients.length),
    prep_minutes: prep,
    cook_minutes: cook,
    servings,
    tags: toArray(node.keywords).join(',').slice(0, 300),
    ingredients,
    steps,
  };
}
