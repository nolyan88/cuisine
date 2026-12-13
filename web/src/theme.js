import { reactive } from 'vue';

// Couleurs des boutons et accents
export const PALETTES = {
  orange: { name: 'Coucher de soleil', b50: '#fff7ed', b100: '#ffedd5', b500: '#f97316', b600: '#ea580c', b700: '#c2410c', g1: '#f97316', g2: '#ec4899' },
  ocean: { name: 'Océan', b50: '#f0f9ff', b100: '#e0f2fe', b500: '#0ea5e9', b600: '#0284c7', b700: '#0369a1', g1: '#06b6d4', g2: '#6366f1' },
  foret: { name: 'Forêt', b50: '#f0fdf4', b100: '#dcfce7', b500: '#22c55e', b600: '#16a34a', b700: '#15803d', g1: '#10b981', g2: '#84cc16' },
  violet: { name: 'Aurore', b50: '#faf5ff', b100: '#f3e8ff', b500: '#a855f7', b600: '#9333ea', b700: '#7e22ce', g1: '#8b5cf6', g2: '#ec4899' },
  rose: { name: 'Framboise', b50: '#fff1f2', b100: '#ffe4e6', b500: '#f43f5e', b600: '#e11d48', b700: '#be123c', g1: '#f43f5e', g2: '#f59e0b' },
};

// Dégradés de fond de l'interface
export const BACKGROUNDS = {
  peche: { name: 'Pêche', bg1: '#fff7ed', bg2: '#fdf2f8' },
  ciel: { name: 'Ciel', bg1: '#e0f2fe', bg2: '#ede9fe' },
  menthe: { name: 'Menthe', bg1: '#d1fae5', bg2: '#cffafe' },
  lavande: { name: 'Lavande', bg1: '#ede9fe', bg2: '#fce7f3' },
  soleil: { name: 'Soleil', bg1: '#fef3c7', bg2: '#ffedd5' },
  bonbon: { name: 'Bonbon', bg1: '#fbcfe8', bg2: '#bfdbfe' },
  aurore: { name: 'Aurore boréale', bg1: '#a7f3d0', bg2: '#c4b5fd' },
  crepuscule: { name: 'Crépuscule', bg1: '#fecdd3', bg2: '#fde68a' },
};

const KEY = 'cuisine-theme-v2';
export const theme = reactive({
  palette: 'orange',
  c1: '#f97316',
  c2: '#ec4899',
  bg: 'peche',
  bgc1: '#fff7ed',
  bgc2: '#fdf2f8',
  bgAngle: 135,
});

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + amt * 2.55)));
  const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}

export function applyTheme() {
  const s = document.documentElement.style;

  // Boutons / accents
  let v;
  if (theme.palette === 'custom') {
    v = {
      b50: shade(theme.c1, 92), b100: shade(theme.c1, 80),
      b500: theme.c1, b600: shade(theme.c1, -12), b700: shade(theme.c1, -25),
      g1: theme.c1, g2: theme.c2,
    };
  } else {
    v = PALETTES[theme.palette] || PALETTES.orange;
  }
  s.setProperty('--b50', v.b50);
  s.setProperty('--b100', v.b100);
  s.setProperty('--b500', v.b500);
  s.setProperty('--b600', v.b600);
  s.setProperty('--b700', v.b700);
  s.setProperty('--g1', v.g1);
  s.setProperty('--g2', v.g2);

  // Fond
  let bg1, bg2;
  if (theme.bg === 'custom') {
    bg1 = theme.bgc1;
    bg2 = theme.bgc2;
  } else {
    const b = BACKGROUNDS[theme.bg] || BACKGROUNDS.peche;
    bg1 = b.bg1;
    bg2 = b.bg2;
  }
  s.setProperty('--bg1', bg1);
  s.setProperty('--bg2', bg2);
  s.setProperty('--bg-angle', `${theme.bgAngle}deg`);

  localStorage.setItem(KEY, JSON.stringify({ ...theme }));
}

export function loadTheme() {
  try {
    Object.assign(theme, JSON.parse(localStorage.getItem(KEY) || '{}'));
  } catch {}
  applyTheme();
}
