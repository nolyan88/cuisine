<script setup>
import { PALETTES, theme, applyTheme } from '../theme.js';

function pick(key) {
  theme.palette = key;
  applyTheme();
}
function custom() {
  theme.palette = 'custom';
  applyTheme();
}
</script>

<template>
  <div class="space-y-6">
    <h1 class="text-2xl font-bold grad-text">Paramètres</h1>

    <section class="card p-5">
      <h2 class="mb-3 font-semibold">Palette de couleurs</h2>
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <button
          v-for="(p, key) in PALETTES"
          :key="key"
          class="rounded-2xl p-2 text-left ring-2 transition hover:scale-[1.03]"
          :class="theme.palette === key ? 'ring-brand-600' : 'ring-transparent'"
          @click="pick(key)"
        >
          <div class="h-16 rounded-xl" :style="{ background: `linear-gradient(135deg, ${p.g1}, ${p.g2})` }"></div>
          <p class="mt-2 text-sm font-medium">{{ p.name }}</p>
        </button>
      </div>
    </section>

    <section class="card p-5">
      <h2 class="mb-3 font-semibold">Personnaliser</h2>
      <div class="flex flex-wrap items-center gap-4">
        <label class="flex items-center gap-2 text-sm">
          Couleur 1
          <input type="color" v-model="theme.c1" @input="custom" class="h-10 w-14 cursor-pointer rounded-lg" />
        </label>
        <label class="flex items-center gap-2 text-sm">
          Couleur 2
          <input type="color" v-model="theme.c2" @input="custom" class="h-10 w-14 cursor-pointer rounded-lg" />
        </label>
        <div class="h-10 flex-1 min-w-32 rounded-xl grad"></div>
      </div>
      <p class="mt-3 text-xs text-stone-500">Le choix est enregistré sur cet appareil.</p>
    </section>
  </div>
</template>
