<script setup>
import { ref } from 'vue';
import {
  theme,
  THEMES,
  BUTTON_PALETTES,
  RADII,
  CARDS,
  applyPreset,
  applyButtonPalette,
  setButtonColor,
  resetTheme,
} from '../theme.js';
import Admin from './Admin.vue';

const tabs = [
  { id: 'themes', label: '✨ Thèmes' },
  { id: 'boutons', label: '🔘 Boutons' },
  { id: 'fond', label: '🌅 Fond' },
  { id: 'style', label: '🧩 Style' },
  { id: 'affichage', label: '🖥️ Affichage' },
  { id: 'admin', label: '⚙️ Admin' },
];
const tab = ref('themes');

const navButtons = [
  { id: 'courses', label: '🛒 Courses' },
  { id: 'import', label: '⬇️ Import' },
  { id: 'params', label: '🎨 Paramètres' },
];

const modes = [
  { id: 'clair', label: '☀️ Clair' },
  { id: 'sombre', label: '🌙 Sombre' },
  { id: 'auto', label: '🖥️ Auto' },
];

function grad(a, b) {
  return { background: `linear-gradient(135deg, ${a}, ${b})` };
}
function markCustomTheme() {
  theme.themeName = 'perso';
}
function confirmReset() {
  if (confirm('Remettre tous les réglages d\'apparence par défaut ?')) resetTheme();
}
</script>

<template>
  <div class="space-y-5">
    <!-- En-tête -->
    <div class="flex flex-wrap items-center gap-3">
      <h1 class="text-2xl font-extrabold k-grad-text">🎨 Paramètres</h1>
      <div class="flex-1"></div>
      <button v-if="tab !== 'admin'" class="k-btn k-soft" @click="confirmReset">↺ Réinitialiser</button>
    </div>

    <!-- Onglets -->
    <div class="k-card flex flex-wrap gap-2 p-2">
      <button
        v-for="t in tabs"
        :key="t.id"
        class="k-btn"
        :class="tab === t.id ? 'k-primary' : 'k-soft'"
        @click="tab = t.id"
      >
        {{ t.label }}
      </button>
    </div>

    <!-- ===== Thèmes ===== -->
    <section v-if="tab === 'themes'" class="k-card p-5">
      <h2 class="mb-1 font-semibold">Thèmes complets</h2>
      <p class="k-muted mb-4 text-sm">
        Un thème règle toute l'interface : fond, couleur principale, mode, boutons et cadres des recettes.
      </p>
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <button
          v-for="(t, key) in THEMES"
          :key="key"
          class="k-choice"
          :class="{ 'k-choice-on': theme.themeName === key }"
          @click="applyPreset(key)"
        >
          <div class="h-16 rounded-lg p-2" :style="grad(t.bg1, t.bg2)">
            <div class="h-full w-2/3 rounded-md" :style="grad(t.g1, t.g2)"></div>
          </div>
          <div class="mt-2 text-left text-sm">{{ t.name }}</div>
        </button>
      </div>
    </section>

    <!-- ===== Boutons ===== -->
    <template v-if="tab === 'boutons'">
      <section class="k-card p-5">
        <h2 class="mb-3 font-semibold">Aperçu</h2>
        <div class="flex flex-wrap gap-2">
          <span class="k-btn k-btn-courses">🛒 Courses</span>
          <span class="k-btn k-btn-import">⬇️ Import</span>
          <span class="k-btn k-btn-params">🎨 Paramètres</span>
        </div>
        <div class="mt-4 grid gap-3 sm:grid-cols-2">
          <div class="k-section k-section-ing text-sm font-semibold">🥕 Cadre des ingrédients</div>
          <div class="k-section k-section-prep text-sm font-semibold">👩‍🍳 Cadre de la préparation</div>
        </div>
      </section>

      <section class="k-card p-5">
        <h2 class="mb-3 font-semibold">Palettes</h2>
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <button
            v-for="(p, key) in BUTTON_PALETTES"
            :key="key"
            class="k-choice"
            :class="{ 'k-choice-on': theme.buttonPalette === key }"
            @click="applyButtonPalette(key)"
          >
            <div class="flex gap-1.5">
              <div class="h-8 flex-1 rounded-md" :style="grad(...p.courses)"></div>
              <div class="h-8 flex-1 rounded-md" :style="grad(...p.import)"></div>
              <div class="h-8 flex-1 rounded-md" :style="grad(...p.params)"></div>
            </div>
            <div class="mt-2 text-left text-sm">{{ p.name }}</div>
          </button>
        </div>
      </section>

      <section class="k-card p-5">
        <h2 class="mb-1 font-semibold">Couleurs personnalisées</h2>
        <p class="k-muted mb-4 text-sm">
          Modifier une couleur passe en palette « Personnalisée »
          <span v-if="theme.buttonPalette === 'perso'">(active)</span>.
        </p>
        <div class="space-y-3">
          <div v-for="b in navButtons" :key="b.id" class="flex flex-wrap items-center gap-3">
            <span class="w-32 text-sm font-medium">{{ b.label }}</span>
            <label class="flex items-center gap-2 text-sm">
              Début
              <input
                type="color"
                class="k-color"
                :value="theme.buttons[b.id].from"
                @input="setButtonColor(b.id, 'from', $event.target.value)"
              />
            </label>
            <label class="flex items-center gap-2 text-sm">
              Fin
              <input
                type="color"
                class="k-color"
                :value="theme.buttons[b.id].to"
                @input="setButtonColor(b.id, 'to', $event.target.value)"
              />
            </label>
            <span class="k-btn" :class="`k-btn-${b.id}`">{{ b.label }}</span>
          </div>
        </div>
      </section>
    </template>

    <!-- ===== Fond ===== -->
    <section v-if="tab === 'fond'" class="k-card space-y-4 p-5">
      <h2 class="font-semibold">Fond</h2>
      <div class="flex flex-wrap items-center gap-4">
        <label class="flex items-center gap-2 text-sm">
          Couleur 1
          <input v-model="theme.bg1" type="color" class="k-color" @input="markCustomTheme" />
        </label>
        <label class="flex items-center gap-2 text-sm">
          Couleur 2
          <input v-model="theme.bg2" type="color" class="k-color" @input="markCustomTheme" />
        </label>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button class="k-btn" :class="theme.bgType === 'linear' ? 'k-primary' : 'k-soft'" @click="theme.bgType = 'linear'">Linéaire</button>
        <button class="k-btn" :class="theme.bgType === 'radial' ? 'k-primary' : 'k-soft'" @click="theme.bgType = 'radial'">Radial</button>
      </div>
      <label v-if="theme.bgType === 'linear'" class="flex items-center gap-3 text-sm">
        Angle
        <input v-model.number="theme.bgAngle" type="range" min="0" max="360" step="5" class="w-48" />
        <span class="k-muted">{{ theme.bgAngle }}°</span>
      </label>
    </section>

    <!-- ===== Style ===== -->
    <template v-if="tab === 'style'">
      <section class="k-card space-y-3 p-5">
        <h2 class="font-semibold">Couleur principale (titres et boutons)</h2>
        <div class="flex flex-wrap items-center gap-4">
          <label class="flex items-center gap-2 text-sm">
            Couleur 1
            <input v-model="theme.g1" type="color" class="k-color" @input="markCustomTheme" />
          </label>
          <label class="flex items-center gap-2 text-sm">
            Couleur 2
            <input v-model="theme.g2" type="color" class="k-color" @input="markCustomTheme" />
          </label>
          <span class="k-btn k-primary">Aperçu du bouton</span>
        </div>
      </section>

      <section class="k-card space-y-3 p-5">
        <h2 class="font-semibold">Arrondi des coins</h2>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="(r, key) in RADII"
            :key="key"
            class="k-btn"
            :class="theme.radius === key ? 'k-primary' : 'k-soft'"
            @click="theme.radius = key"
          >
            {{ r.name }}
          </button>
        </div>
      </section>

      <section class="k-card space-y-3 p-5">
        <h2 class="font-semibold">Style des cartes</h2>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="(c, key) in CARDS"
            :key="key"
            class="k-btn"
            :class="theme.cardStyle === key ? 'k-primary' : 'k-soft'"
            @click="theme.cardStyle = key"
          >
            {{ c.name }}
          </button>
        </div>
      </section>
    </template>

    <!-- ===== Affichage ===== -->
    <section v-if="tab === 'affichage'" class="k-card space-y-5 p-5">
      <div class="space-y-2">
        <h2 class="font-semibold">Mode</h2>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="m in modes"
            :key="m.id"
            class="k-btn"
            :class="theme.mode === m.id ? 'k-primary' : 'k-soft'"
            @click="theme.mode = m.id"
          >
            {{ m.label }}
          </button>
        </div>
      </div>
      <div class="space-y-2">
        <h2 class="font-semibold">Taille du texte : {{ theme.fontSize }} px</h2>
        <input v-model.number="theme.fontSize" type="range" min="12" max="22" step="1" class="w-64" />
      </div>
    </section>

    <!-- ===== Admin ===== -->
    <section v-if="tab === 'admin'">
      <Admin />
    </section>
  </div>
</template>
