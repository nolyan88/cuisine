import { reactive } from 'vue';

export const PRESETS = {
  sunset: { name: 'Coucher de soleil', g1: '#f97316', g2: '#ec4899', bg1: '#fff7ed', bg2: '#fdf2f8' },
  ocean: { name: 'Océan', g1: '#06b6d4', g2: '#6366f1', bg1: '#e0f2fe', bg2: '#ede9fe' },
  forest: { name: 'Forêt', g1: '#10b981', g2: '#84cc16', bg1: '#d1fae5', bg2: '#ecfccb' },
  aurora: { name: 'Aurore', g1: '#8b5cf6', g2: '#ec4899', bg1: '#ede9fe', bg2: '#fce7f3' },
  berry: { name: 'Framboise', g1: '#f43f5e', g2: '#f59e0b', bg1: '#ffe4e6', bg2: '#fef3c7' },
  night: { name: 'Nuit', g1: '#6366f1', g2: '#a855f7', bg1: '#1e1b4b', bg2: '#312e81', mode: 'dark' },
};

const KEY = 'cuisine-theme-v4';
const DEFAULTS = {
  g1: '#f97316',
  g2: '#ec4899',
  bg1: '#fff7ed',
  bg2: '#fdf2f8',
  bgAngle: 135,
  bgType: 'linear',
  radius: 16,
  mode: 'light',
  fontSize: 16,
};

export const theme = reactive({ ...DEFAULTS });

export function applyTheme() {
  const s = document.documentElement.style;
  s.setProperty('--g1', theme.g1);
  s.setProperty('--g2', theme.g2);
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

  localStorage.setItem(KEY, JSON.stringify({ ...theme }));
}

export function applyPreset(key) {
  const p = PRESETS[key];
  if (!p) return;
  theme.g1 = p.g1;
  theme.g2 = p.g2;
  theme.bg1 = p.bg1;
  theme.bg2 = p.bg2;
  theme.mode = p.mode || (theme.mode === 'dark' ? 'light' : theme.mode);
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
