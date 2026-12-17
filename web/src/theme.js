import { reactive, watch } from 'vue';

const STORAGE_KEY = 'cuisine-theme';

/* ---------- Palettes des boutons de la barre (+ cadres des recettes) ---------- */
export const BUTTON_PALETTES = {
  vitamine: {
    name: 'Vitamine',
    courses: ['#fb923c', '#f59e0b'],
    import: ['#8b5cf6', '#6366f1'],
    params: ['#ec4899', '#f43f5e'],
    frames: ['#ea580c', '#2563eb'],
  },
  ocean: {
    name: 'Océan',
    courses: ['#06b6d4', '#0ea5e9'],
    import: ['#3b82f6', '#6366f1'],
    params: ['#14b8a6', '#10b981'],
    frames: ['#0891b2', '#4f46e5'],
  },
  foret: {
    name: 'Forêt',
    courses: ['#22c55e', '#16a34a'],
    import: ['#84cc16', '#65a30d'],
    params: ['#10b981', '#0d9488'],
    frames: ['#16a34a', '#0d9488'],
  },
  pastel: {
    name: 'Pastel',
    courses: ['#fdba74', '#fb7185'],
    import: ['#a78bfa', '#818cf8'],
    params: ['#f472b6', '#e879f9'],
    frames: ['#e879a0', '#8b5cf6'],
  },
  neon: {
    name: 'Néon',
    courses: ['#f43f5e', '#d946ef'],
    import: ['#22d3ee', '#3b82f6'],
    params: ['#a3e635', '#22c55e'],
    frames: ['#d946ef', '#06b6d4'],
  },
  sobre: {
    name: 'Sobre',
    courses: ['#57534e', '#292524'],
    import: ['#64748b', '#334155'],
    params: ['#71717a', '#3f3f46'],
    frames: ['#57534e', '#475569'],
  },
};

/* ---------- Thèmes complets ---------- */
export const THEMES = {
  coucher: { name: 'Coucher de soleil', g1: '#f97316', g2: '#ec4899', bg1: '#fff7ed', bg2: '#fdf2f8', buttons: 'vitamine', mode: 'clair' },
  ocean: { name: 'Océan', g1: '#06b6d4', g2: '#6366f1', bg1: '#ecfeff', bg2: '#eef2ff', buttons: 'ocean', mode: 'clair' },
  foret: { name: 'Forêt', g1: '#22c55e', g2: '#84cc16', bg1: '#f0fdf4', bg2: '#f7fee7', buttons: 'foret', mode: 'clair' },
  aurore: { name: 'Aurore', g1: '#a855f7', g2: '#ec4899', bg1: '#faf5ff', bg2: '#fdf2f8', buttons: 'pastel', mode: 'clair' },
  framboise: { name: 'Framboise', g1: '#f43f5e', g2: '#f59e0b', bg1: '#fff1f2', bg2: '#fef3c7', buttons: 'vitamine', mode: 'clair' },
  nuit: { name: 'Nuit', g1: '#6366f1', g2: '#a855f7', bg1: '#1e1b4b', bg2: '#312e81', buttons: 'neon', mode: 'sombre' },
};

// Alias pour compatibilité avec d'anciens imports
export const PALETTES = THEMES;
export const PRESETS = THEMES;
export const ACCENTS = THEMES;

export const RADII = {
  carre: { name: 'Carré', px: 4 },
  doux: { name: 'Doux', px: 12 },
  rond: { name: 'Très arrondi', px: 20 },
};

export const CARDS = {
  verre: { name: 'Verre', bg: 'rgba(255,255,255,0.78)', blur: 14, border: 'rgba(255,255,255,0.7)' },
  blanc: { name: 'Blanc', bg: '#ffffff', blur: 0, border: '#e7e5e4' },
  leger: { name: 'Léger', bg: 'rgba(255,255,255,0.5)', blur: 6, border: 'rgba(255,255,255,0.5)' },
};

function paletteToButtons(key) {
  const p = BUTTON_PALETTES[key] || BUTTON_PALETTES.vitamine;
  return {
    courses: { from: p.courses[0], to: p.courses[1] },
    import: { from: p.import[0], to: p.import[1] },
    params: { from: p.params[0], to: p.params[1] },
  };
}

const DEFAULTS = {
  themeName: 'coucher',
  g1: '#f97316',
  g2: '#ec4899',
  bg1: '#fff7ed',
  bg2: '#fdf2f8',
  bgAngle: 135,
  bgType: 'linear',
  radius: 'rond',
  cardStyle: 'verre',
  mode: 'clair',
  fontSize: 16,
  buttonPalette: 'vitamine',
  buttons: paletteToButtons('vitamine'),
};

function freshDefaults() {
  return JSON.parse(JSON.stringify(DEFAULTS));
}

export const theme = reactive(freshDefaults());

/* Éclaircit une couleur (#rrggbb) vers le blanc : sert aux fonds et bordures des cadres */
function mix(hex, amount) {
  const h = (hex || '#888888').replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) =>
    Math.round(c + (255 - c) * amount)
  );
  return `rgb(${ch[0]}, ${ch[1]}, ${ch[2]})`;
}

/* ---------- Application des variables CSS ---------- */
export function applyTheme() {
  const root = document.documentElement;
  const body = document.body;
  const card = CARDS[theme.cardStyle] || CARDS.verre;
  const radius = RADII[theme.radius]?.px ?? 16;
  const dark =
    theme.mode === 'sombre' ||
    (theme.mode === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  const set = (k, v) => root.style.setProperty(k, v);
  set('--g1', theme.g1);
  set('--g2', theme.g2);
  set('--acc', theme.g1);
  set('--bg1', theme.bg1);
  set('--bg2', theme.bg2);
  set('--bg-angle', `${theme.bgAngle}deg`);
  set('--radius', `${radius}px`);
  set('--card-bg', dark ? 'rgba(30,27,75,0.75)' : card.bg);
  set('--card-blur', `${card.blur}px`);
  set('--card-border', dark ? 'rgba(255,255,255,0.12)' : card.border);
  set('--font-size', `${theme.fontSize}px`);

  for (const b of ['courses', 'import', 'params']) {
    set(`--btn-${b}-from`, theme.buttons[b].from);
    set(`--btn-${b}-to`, theme.buttons[b].to);
  }

  // Cadres des recettes : suivent la palette choisie (ou les boutons en mode perso)
  const frames = BUTTON_PALETTES[theme.buttonPalette]?.frames || [
    theme.buttons.courses.from,
    theme.buttons.import.from,
  ];
  frames.forEach((c, i) => {
    const n = i + 1;
    set(`--frame${n}`, c);
    set(`--frame${n}-bg`, dark ? 'rgba(255,255,255,0.06)' : mix(c, 0.92));
    set(`--frame${n}-bd`, dark ? mix(c, 0.1) : mix(c, 0.6));
  });

  body.classList.toggle('bg-radial', theme.bgType === 'radial');
  body.classList.toggle('dark', dark);
}

/* ---------- Actions ---------- */
export function applyButtonPalette(key) {
  if (!BUTTON_PALETTES[key]) return;
  theme.buttonPalette = key;
  theme.buttons = paletteToButtons(key);
}

export function setButtonColor(button, which, value) {
  theme.buttons[button][which] = value;
  theme.buttonPalette = 'perso';
}

export function applyPreset(key) {
  const t = THEMES[key];
  if (!t) return;
  Object.assign(theme, {
    themeName: key,
    g1: t.g1,
    g2: t.g2,
    bg1: t.bg1,
    bg2: t.bg2,
    mode: t.mode || 'clair',
  });
  applyButtonPalette(t.buttons);
}

export function resetTheme() {
  Object.assign(theme, freshDefaults());
}

export function loadTheme() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      const def = freshDefaults();
      Object.assign(theme, def, saved, {
        buttons: {
          courses: { ...def.buttons.courses, ...(saved.buttons?.courses || {}) },
          import: { ...def.buttons.import, ...(saved.buttons?.import || {}) },
          params: { ...def.buttons.params, ...(saved.buttons?.params || {}) },
        },
      });
    }
  } catch {
    /* réglages illisibles : on garde les valeurs par défaut */
  }
  applyTheme();
}

// Mode auto : suit le système en direct
window
  .matchMedia('(prefers-color-scheme: dark)')
  .addEventListener('change', () => theme.mode === 'auto' && applyTheme());

// Applique et sauvegarde à chaque changement
watch(
  theme,
  () => {
    applyTheme();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(theme));
  },
  { deep: true }
);
