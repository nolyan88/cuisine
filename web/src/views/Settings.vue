<script setup>
import { PRESETS, theme, applyTheme, applyPreset, resetTheme } from '../theme.js';

function set(key, val) {
  theme[key] = val;
  applyTheme();
}

const radii = [
  { v: 4, label: 'Carré' },
  { v: 16, label: 'Doux' },
  { v: 28, label: 'Très arrondi' },
];
const modes = [
  { v: 'light', label: '☀️ Clair' },
  { v: 'dark', label: '🌙 Sombre' },
  { v: 'auto', label: '🖥️ Auto' },
];
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-bold k-grad-text">🎨 Paramètres d'apparence</h1>
      <button class="k-btn k-soft" @click="resetTheme">↺ Réinitialiser</button>
    </div>

    <section class="k-card p-5">
      <h2 class="font-semibold">✨ Thèmes complets</h2>
      <div class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <button
          v-for="(p, key) in PRESETS"
          :key="key"
          class="cursor-pointer overflow-hidden rounded-2xl border-0 bg-transparent p-0 text-left transition hover:scale-[1.04]"
          @click="applyPreset(key)"
        >
          <div class="h-20 p-2" :style="{ background: `linear-gradient(135deg, ${p.bg1}, ${p.bg2})` }">
            <div class="h-full w-2/3 rounded-xl" :style="{ background: `linear-gradient(135deg, ${p.g1}, ${p.g2})` }"></div>
          </div>
          <p class="px-2 py-1.5 text-sm font-medium">{{ p.name }}</p>
        </button>
      </div>
    </section>

    <section class="k-card space-y-4 p-5">
      <h2 class="font-semibold">🌅 Fond</h2>
      <div class="flex flex-wrap items-center gap-4">
        <label class="flex items-center gap-2 text-sm">Couleur 1
          <input type="color" v-model="theme.bg1" @input="applyTheme" class="h-10 w-14 cursor-pointer rounded-lg border-0" />
        </label>
        <label class="flex items-center gap-2 text-sm">Couleur 2
          <input type="color" v-model="theme.bg2" @input="applyTheme" class="h-10 w-14 cursor-pointer rounded-lg border-0" />
        </label>
        <label class="flex items-center gap-2 text-sm">Angle
          <input type="range" min="0" max="360" step="15" v-model.number="theme.bgAngle" @input="applyTheme" class="w-32" />
          <span class="k-muted w-10">{{ theme.bgAngle }}°</span>
        </label>
        <div class="flex gap-2">
          <button class="k-btn" :class="theme.bgType === 'linear' ? 'k-primary' : 'k-soft'" @click="set('bgType', 'linear')">Linéaire</button>
          <button class="k-btn" :class="theme.bgType === 'radial' ? 'k-primary' : 'k-soft'" @click="set('bgType', 'radial')">Radial</button>
        </div>
      </div>
    </section>

    <section class="k-card space-y-4 p-5">
      <h2 class="font-semibold">🔘 Couleur des boutons et titres</h2>
      <div class="flex flex-wrap items-center gap-4">
        <label class="flex items-center gap-2 text-sm">Couleur 1
          <input type="color" v-model="theme.g1" @input="applyTheme" class="h-10 w-14 cursor-pointer rounded-lg border-0" />
        </label>
        <label class="flex items-center gap-2 text-sm">Couleur 2
          <input type="color" v-model="theme.g2" @input="applyTheme" class="h-10 w-14 cursor-pointer rounded-lg border-0" />
        </label>
        <button class="k-btn k-primary">Aperçu du bouton</button>
      </div>
    </section>

    <section class="k-card space-y-5 p-5">
      <h2 class="font-semibold">🧩 Style</h2>
      <div>
        <p class="k-muted mb-2 text-sm">Arrondi des coins</p>
        <div class="flex flex-wrap gap-2">
          <button v-for="r in radii" :key="r.v" class="k-btn" :class="theme.radius === r.v ? 'k-primary' : 'k-soft'" @click="set('radius', r.v)">{{ r.label }}</button>
        </div>
      </div>
      <div>
        <p class="k-muted mb-2 text-sm">Mode</p>
        <div class="flex flex-wrap gap-2">
          <button v-for="m in modes" :key="m.v" class="k-btn" :class="theme.mode === m.v ? 'k-primary' : 'k-soft'" @click="set('mode', m.v)">{{ m.label }}</button>
        </div>
      </div>
      <div>
        <p class="k-muted mb-2 text-sm">Taille du texte : {{ theme.fontSize }} px</p>
        <input type="range" min="14" max="20" step="1" v-model.number="theme.fontSize" @input="applyTheme" class="w-64" />
      </div>
    </section>
  </div>
</template>
