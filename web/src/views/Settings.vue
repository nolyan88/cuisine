<script setup>
import { PALETTES, BACKGROUNDS, theme, applyTheme } from '../theme.js';

function pickPalette(key) {
  theme.palette = key;
  applyTheme();
}
function customPalette() {
  theme.palette = 'custom';
  applyTheme();
}
function pickBg(key) {
  theme.bg = key;
  applyTheme();
}
function customBg() {
  theme.bg = 'custom';
  applyTheme();
}
</script>

<template>
  <div class="space-y-6">
    <h1 class="text-2xl font-bold grad-text">🎨 Paramètres</h1>

    <section class="card p-5">
      <h2 class="mb-1 font-semibold">Fond de l'interface</h2>
      <p class="mb-3 text-sm text-stone-500">Choisis le dégradé qui s'affiche derrière toute l'application.</p>
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          v-for="(b, key) in BACKGROUNDS"
          :key="key"
          class="rounded-2xl p-2 text-left ring-2 transition hover:scale-[1.03]"
          :class="theme.bg === key ? 'ring-brand-600' : 'ring-transparent'"
          @click="pickBg(key)"
        >
          <div class="h-16 rounded-xl ring-1 ring-black/5" :style="{ background: `linear-gradient(135deg, ${b.bg1}, ${b.bg2})` }"></div>
          <p class="mt-2 text-sm font-medium">{{ b.name }}</p>
        </button>
      </div>

      <div class="mt-5 rounded-2xl bg-white/60 p-4 ring-1 ring-stone-200">
        <h3 class="mb-3 text-sm font-semibold">Créer mon propre dégradé</h3>
        <div class="flex flex-wrap items-center gap-4">
          <label class="flex items-center gap-2 text-sm">
            Couleur 1
            <input type="color" v-model="theme.bgc1" @input="customBg" class="h-10 w-14 cursor-pointer rounded-lg" />
          </label>
          <label class="flex items-center gap-2 text-sm">
            Couleur 2
            <input type="color" v-model="theme.bgc2" @input="customBg" class="h-10 w-14 cursor-pointer rounded-lg" />
          </label>
          <label class="flex items-center gap-2 text-sm">
            Angle
            <input type="range" min="0" max="360" step="15" v-model.number="theme.bgAngle" @input="applyTheme" class="w-32" />
            <span class="w-10 text-stone-500">{{ theme.bgAngle }}°</span>
          </label>
          <div
            class="h-10 min-w-32 flex-1 rounded-xl ring-1 ring-black/5"
            :style="{ background: `linear-gradient(${theme.bgAngle}deg, ${theme.bgc1}, ${theme.bgc2})` }"
          ></div>
        </div>
      </div>
    </section>

    <section class="card p-5">
      <h2 class="mb-1 font-semibold">Couleur des boutons</h2>
      <p class="mb-3 text-sm text-stone-500">S'applique aux boutons principaux, aux titres et aux accents.</p>
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <button
          v-for="(p, key) in PALETTES"
          :key="key"
          class="rounded-2xl p-2 text-left ring-2 transition hover:scale-[1.03]"
          :class="theme.palette === key ? 'ring-brand-600' : 'ring-transparent'"
          @click="pickPalette(key)"
        >
          <div class="h-16 rounded-xl" :style="{ background: `linear-gradient(135deg, ${p.g1}, ${p.g2})` }"></div>
          <p class="mt-2 text-sm font-medium">{{ p.name }}</p>
        </button>
      </div>

      <div class="mt-5 flex flex-wrap items-center gap-4 rounded-2xl bg-white/60 p-4 ring-1 ring-stone-200">
        <label class="flex items-center gap-2 text-sm">
          Couleur 1
          <input type="color" v-model="theme.c1" @input="customPalette" class="h-10 w-14 cursor-pointer rounded-lg" />
        </label>
        <label class="flex items-center gap-2 text-sm">
          Couleur 2
          <input type="color" v-model="theme.c2" @input="customPalette" class="h-10 w-14 cursor-pointer rounded-lg" />
        </label>
        <div class="h-10 min-w-32 flex-1 rounded-xl grad"></div>
      </div>
      <p class="mt-3 text-xs text-stone-500">Les choix sont enregistrés sur cet appareil.</p>
    </section>
  </div>
</template>
