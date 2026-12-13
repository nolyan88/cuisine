import { reactive } from 'vue';

export const PALETTES = {
  orange: { name: 'Coucher de soleil', b50: '#fff7ed', b100: '#ffedd5', b500: '#f97316', b600: '#ea580c', b700: '#c2410c', g1: '#f97316', g2: '#ec4899', bg1: '#fff7ed', bg2: '#fdf2f8' },
  ocean: { name: 'Océan', b50: '#f0f9ff', b100: '#e0f2fe', b500: '#0ea5e9', b600: '#0284c7', b700: '#0369a1', g1: '#06b6d4', g2: '#6366f1', bg1: '#ecfeff', bg2: '#eef2ff' },
  foret: { name: 'Forêt', b50: '#f0fdf4', b100: '#dcfce7', b500: '#22c55e', b600: '#16a34a', b700: '#15803d', g1: '#10b981', g2: '#84cc16', bg1: '#ecfdf5', bg2: '#f7fee7' },
  violet: { name: 'Aurore', b50: '#faf5ff', b100: '#f3e8ff', b500: '#a855f7', b600: '#9333ea', b700: '#7e22ce', g1: '#8b5cf6', g2: '#ec4899', bg1: '#f5f3ff', bg2: '#fdf2f8' },
  rose: { name: 'Framboise', b50: '#fff1f2', b100: '#ffe4e6', b500: '#f43f5e', b600: '#e11d48', b700: '#be123c', g1: '#f43f5e', g2: '#f59e0b', bg1: '#fff1f2', bg2: '#fffbeb' },
};

const KEY = 'cuisine-theme';
export const theme = reactive({ palette: 'orange', c1: '#f97316', c2: '#ec4899' });

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + amt * 2.55)));
  const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}

function setVars(v) {
  const s = document.documentElement.style;
  s.setProperty('--b50', v.b50); s.setProperty('--b100', v.b100);
  s.setProperty('--b500', v.b500); s.setProperty('--b600', v.b600); s.setProperty('--b700', v.b700);
  s.setProperty('--g1', v.g1); s.setProperty('--g2', v.g2);
  s.setProperty('--bg1', v.bg1); s.setProperty('--bg2', v.bg2);
}

export function applyTheme() {
  if (theme.palette === 'custom') {
    setVars({
      b50: shade(theme.c1, 92), b100: shade(theme.c1, 80),
      b500: theme.c1, b600: shade(theme.c1, -12), b700: shade(theme.c1, -25),
      g1: theme.c1, g2: theme.c2,
      bg1: shade(theme.c1, 93), bg2: shade(theme.c2, 93),
    });
  } else {
    setVars(PALETTES[theme.palette] || PALETTES.orange);
  }
  localStorage.setItem(KEY, JSON.stringify({ palette: theme.palette, c1: theme.c1, c2: theme.c2 }));
}

export function loadTheme() {
  try {
    Object.assign(theme, JSON.parse(localStorage.getItem(KEY) || '{}'));
  } catch {}
  applyTheme();
}
