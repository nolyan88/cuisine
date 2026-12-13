import { reactive } from 'vue';

// Thèmes complets (fond + boutons + cartes en un clic)
export const PRESETS = {
  sunset: { name: 'Coucher de soleil', g1: '#f97316', g2: '#ec4899', bg1: '#fff7ed', bg2: '#fdf2f8' },
  ocean: { name: 'Océan', g1: '#06b6d4', g2: '#6366f1', bg1: '#e0f2fe', bg2: '#ede9fe' },
  forest: { name: 'Forêt', g1: '#10b981', g2: '#84cc16', bg1: '#d1fae5', bg2: '#ecfccb' },
  aurora: { name: 'Aurore', g1: '#8b5cf6', g2: '#ec4899', bg1: '#ede9fe', bg2: '#fce7f3' },
  berry: { name: 'Framboise', g1: '#f43f5e', g2: '#f59e0b', bg1: '#ffe4e6', bg2: '#fef3c7' },
  candy: { name: 'Bonbon', g1: '#ec4899', g2: '#3b82f6', bg1: '#fbcfe8', bg2: '#bfdbfe' },
  mint: { name: 'Menthe', g1: '#14b8a6', g2: '#3b82f6', bg1: '#ccfbf1', bg2: '#dbeafe' },
  gold: { name: 'Miel', g1: '#f59e0b', g2: '#ef4444', bg1: '#fef3c7', bg2: '#ffedd5' },
  night: { name: 'Nuit', g1: '#6366f1', g2: '#a855f7', bg1: '#1e1b4b', bg2: '#312e81', mode: 'dark' },
  graphite: { name: 'Graphite', g1: '#64748b', g2: '#0ea5e9', bg1: '#f1f5f9', bg2: '#e2e8f0' },
};

export const BACKGROUNDS = {
  peche: { name: 'Pêche', bg1: '#fff7ed', bg2: '#fdf2f8' },
  ciel: { name: 'Ciel', bg1: '#e0f2fe', bg2: '#ede9fe' },
  menthe: { name: 'Menthe', bg1: '#d1fae5', bg2: '#cffafe' },
  lavande: { name: 'Lavande', bg1: '#ede9fe', bg2: '#fce7f3' },
  soleil: { name: 'Soleil', bg1: '#fef3c7', bg2: '#ffedd5' },
  bonbon: { name: 'Bonbon', bg1: '#fbcfe8', bg2: '#bfdbfe' },
  boreale: { name: 'Aurore boréale', bg1: '#a7f3d0', bg2: '#c4b5fd' },
  crepuscule: { name: 'Crépuscule', bg1: '#fecdd3', bg2: '#fde68a' },
  glace: { name: 'Glace', bg1: '#f0f9ff', bg2: '#f5f3ff' },
  corail: { name: 'Corail', bg1: '#ffe4e6', bg2: '#ffedd5' },
  nuit: { name: 'Nuit étoilée', bg1: '#1e1b4b', bg2: '#4c1d95' },
  abysse: { name: 'Abysses', bg1: '#0c4a6e', bg2: '#134e4a' },
};

export const ACCENTS = {
  orange: { name: 'Orange', g1: '#f97316', g2: '#ec4899' },
  ocean: { name: 'Océan', g1: '#06b6d4', g2: '#6366f1' },
  foret: { name: 'Forêt', g1: '#10b981', g2: '#84cc16' },
  violet: { name: 'Violet', g1: '#8b5cf6', g2: '#ec4899' },
  framboise: { name: 'Framboise', g1: '#f43f5e', g2: '#f59e0b' },
  ciel: { name: 'Ciel', g1: '#0ea5e9', g2: '#10b981' },
  miel: { name: 'Miel', g1: '#f59e0b', g2: '#ef4444' },
  neon: { name: 'Néon', g1: '#22d3ee', g2: '#a3e635' },
  rubis: { name: 'Rubis', g1: '#e11d48', g2: '#7c3aed' },
  ardoise: { name: 'Ardoise', g1: '#475569', g2: '#0ea5e9' },
};

const KEY = 'cuisine-theme-v3';
const DEFAULTS = {
  g1: '#f97316',
  g2: '#ec4899',
  bg1: '#fff7ed',
  bg2: '#fdf2f8',
  bgAngle: 135,
  bgType: 'linear', // linear | radial
  cardStyle: 'glass', // glass | white | tinted
  radius: 16, // 4 | 16 | 28
  mode: 'light', // light | dark | auto
  fontSize: 16,
};

export const theme = reactive({ ...DEFAULTS });

export function applyTheme() {
  const s = document.documentElement.style;
  s.setProperty('--g1', theme.g1);
  s.setProperty('--g2', theme.g2);
  s.setProperty('--acc', theme.g1);
  s.setProperty('--bg1', theme.bg1);
  s.setProperty('--bg2', theme.bg2);
  s.setProperty('--bg-angle', `${theme.bgAngle}deg`);
  s.setProperty('--radius', `${theme.radius}px`);
  s.setProperty('--font-size', `${theme.fontSize}px`);

  const dark =
    theme.mode === 'dark' ||
    (theme.mode === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.body.classList.toggle('dark', dark);
  document.body.classList.toggle('bg-radial', theme.bgType === 'radial');

  // Style des cartes
  if (theme.cardStyle === 'white') {
    s.setProperty('--card-bg', dark ? 'rgba(30,27,38,0.96)' : '#ffffff');
    s.setProperty('--card-blur', '0px');
  } else if (theme.cardStyle === 'tinted') {
    s.setProperty('--card-bg', dark ? `color-mix(in srgb, ${theme.g1} 14%, rgba(24,22,32,0.85))` : `color-mix(in srgb, ${theme.g1} 10%, rgba(255,255,255,0.85))`);
    s.setProperty('--card-blur', '10px');
  } else {
    s.setProperty('--card-bg', dark ? 'rgba(30,27,38,0.72)' : 'rgba(255,255,255,0.78)');
    s.setProperty('--card-blur', '14px');
  }

  localStorage.setItem(KEY, JSON.stringify({ ...theme }));
}

export function applyPreset(key) {
  const p = PRESETS[key];
  if (!p) return;
  theme.g1 = p.g1;
  theme.g2 = p.g2;
  theme.bg1 = p.bg1;
  theme.bg2 = p.bg2;
  if (p.mode) theme.mode = p.mode;
  else if (theme.mode === 'dark') theme.mode = 'light';
  applyTheme();
}

export function resetTheme() {
  Object.assign(theme, DEFAULTS);
  applyTheme();
}

export function loadTheme() {
  try {
    Object.assign(theme, JSON.parse(localStorage.getItem(KEY) || '{}'));
  } catch {}
  applyTheme();
}
