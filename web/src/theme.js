import { reactive, watch } from 'vue';

export const PALETTES = {
  orange: { name: 'Orange', g1: '#f97316', g2: '#ec4899', acc: '#ea580c' },
  ocean: { name: 'Océan', g1: '#0ea5e9', g2: '#6366f1', acc: '#0284c7' },
  foret: { name: 'Forêt', g1: '#10b981', g2: '#84cc16', acc: '#059669' },
  violet: { name: 'Violet', g1: '#8b5cf6', g2: '#ec4899', acc: '#7c3aed' },
  rose: { name: 'Rose', g1: '#ec4899', g2: '#f43f5e', acc: '#db2777' },
  soleil: { name: 'Soleil', g1: '#facc15', g2: '#f97316', acc: '#ca8a04' },
  cerise: { name: 'Cerise', g1: '#e11d48', g2: '#be123c', acc: '#e11d48' },
  menthe: { name: 'Menthe', g1: '#14b8a6', g2: '#06b6d4', acc: '#0d9488' },
  ardoise: { name: 'Ardoise', g1: '#475569', g2: '#1e293b', acc: '#334155' },
  or: { name: 'Or', g1: '#f59e0b', g2: '#d97706', acc: '#b45309' },
};

// Alias : Settings.vue peut utiliser l'un ou l'autre nom
export const PRESETS = PALETTES;
export const ACCENTS = PALETTES;

export const BACKGROUNDS = {
  creme: { name: 'Crème', bg1: '#fff7ed', bg2: '#fdf2f8' },
  aurore: { name: 'Aurore', bg1: '#fef3c7', bg2: '#fce7f3' },
  lavande: { name: 'Lavande', bg1: '#f5f3ff', bg2: '#eff6ff' },
  menthe: { name: 'Menthe', bg1: '#ecfdf5', bg2: '#f0fdfa' },
  ciel: { name: 'Ciel', bg1: '#f0f9ff', bg2: '#eef2ff' },
  sable: { name: 'Sable', bg1: '#fafaf9', bg2: '#f5f5f4' },
  nuit: { name: 'Nuit', bg1: '#1e1b2e', bg2: '#0f0d18' },
  aube: { name: 'Aube', bg1: '#fdf4ff', bg2: '#fff1f2' },
  neutre: { name: 'Neutre', bg1: '#ffffff', bg2: '#f4f4f5' },
  ocean: { name: 'Océan', bg1: '#e0f2fe', bg2: '#dbeafe' },
};

const DEFAULTS = {
  palette: 'orange',
  usePalette: true,
  custom: { g1: '#f97316', g2: '#ec4899', acc: '#ea580c' },
  background: 'creme',
  bgCustom: { bg1: '#fff7ed', bg2: '#fdf2f8' },
  bgAngle: 135,
  bgType: 'linear',
  cardStyle: 'verre',
  radius: 'doux',
  mode: 'clair',
  fontSize: 16,
};

export const theme = reactive({
  ...DEFAULTS,
  custom: { ...DEFAULTS.custom },
  bgCustom: { ...DEFAULTS.bgCustom },
});

const RADII = { carre: 4, doux: 16, rond: 28 };
const CARDS = {
  verre: { bg: 'rgba(255,255,255,0.78)', blur: 14, border: 'rgba(255,255,255,0.7)' },
  blanc: { bg: '#ffffff', blur: 0, border: '#e7e5e4' },
  colore: { bg: 'rgba(255,255,255,0.55)', blur: 6, border: 'rgba(249,115,22,0.25)' },
};

export function applyTheme() {
  const root = document.documentElement;
  const body = document.body;
  const pal = theme.usePalette ? (PALETTES[theme.palette] || PALETTES.orange) : theme.custom;
  const bg = BACKGROUNDS[theme.background] || theme.bgCustom;
  const card = CARDS[theme.cardStyle] || CARDS.verre;
  const dark = theme.mode === 'sombre' || (theme.mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);

  root.style.setProperty('--g1', pal.g1);
  root.style.setProperty('--g2', pal.g2);
  root.style.setProperty('--acc', pal.acc);
  root.style.setProperty('--bg1', bg.bg1);
  root.style.setProperty('--bg2', bg.bg2);
  root.style.setProperty('--bg-angle', `${theme.bgAngle}deg`);
  root.style.setProperty('--radius', `${RADII[theme.radius] ?? 16}px`);
  root.style.setProperty('--card-bg', card.bg);
  root.style.setProperty('--card-blur', `${card.blur}px`);
  root.style.setProperty('--card-border', card.border);
  root.style.setProperty('--font-size', `${theme.fontSize}px`);

  body.classList.toggle('bg-radial', theme.bgType === 'radial');
  body.classList.toggle('dark', dark);
}

// Applique une palette prédéfinie par son nom
export function applyPreset(name) {
  if (PALETTES[name]) {
    theme.usePalette = true;
    theme.palette = name;
  }
  applyTheme();
}

// Remet les réglages d'origine
export function resetTheme() {
  Object.assign(theme, DEFAULTS, {
    custom: { ...DEFAULTS.custom },
    bgCustom: { ...DEFAULTS.bgCustom },
  });
  applyTheme();
}

// Charge le thème au démarrage de l'application
export function loadTheme() {
  applyTheme();
}

watch(theme, applyTheme, { deep: true });
