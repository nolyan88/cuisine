<script setup>
import { ref, reactive, onMounted, watch } from 'vue';
import { api } from '../api.js';

const recipes = ref([]);
const filters = ref({ categories: [], diets: [] });
const loading = ref(true);
const f = reactive({ q: '', category: '', diet: '', difficulty: '', maxTime: '', favorites: false });

/* Mode d'affichage : small (petites vignettes) | list (liste) | large (grosses icônes) */
const MODES = [
  { id: 'small', icon: '▦', label: 'Petites vignettes' },
  { id: 'list', icon: '☰', label: 'Liste' },
  { id: 'large', icon: '▣', label: 'Grosses icônes' },
];
const savedMode = localStorage.getItem('cuisine-view-mode');
const viewMode = ref(MODES.some((m) => m.id === savedMode) ? savedMode : 'large');
watch(viewMode, (v) => localStorage.setItem('cuisine-view-mode', v));

async function load() {
  loading.value = true;
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.category) p.set('category', f.category);
  if (f.diet) p.set('diet', f.diet);
  if (f.difficulty) p.set('difficulty', f.difficulty);
  if (f.maxTime) p.set('maxTime', f.maxTime);
  if (f.favorites) p.set('favorites', '1');
  recipes.value = await api.get('/api/recipes?' + p.toString());
  loading.value = false;
}

let t;
watch(f, () => {
  clearTimeout(t);
  t = setTimeout(load, 250);
});

onMounted(async () => {
  filters.value = await api.get('/api/filters');
  await load();
});

async function toggleFav(r, e) {
  e.preventDefault();
  e.stopPropagation();
  const res = await api.post(`/api/recipes/${r.id}/favorite`);
  r.is_favorite = res.is_favorite ? 1 : 0;
}

function reset() {
  Object.assign(f, { q: '', category: '', diet: '', difficulty: '', maxTime: '', favorites: false });
}

function diffClass(d) {
  return d === 'facile' ? 'k-tag-facile' : d === 'difficile' ? 'k-tag-difficile' : 'k-tag-moyen';
}
</script>

<template>
  <div class="space-y-5">
    <div class="k-card space-y-3 p-4">
      <input v-model="f.q" class="k-input" placeholder="🔍 Rechercher une recette…" />
      <div class="flex flex-wrap items-center gap-2">
        <select v-model="f.category" class="k-sel k-sel-orange">
          <option value="">🍽️ Toutes catégories</option>
          <option v-for="c in filters.categories" :key="c" :value="c">{{ c }}</option>
        </select>
        <select v-model="f.diet" class="k-sel k-sel-green">
          <option value="">🥗 Tous régimes</option>
          <option v-for="d in filters.diets" :key="d" :value="d">{{ d }}</option>
        </select>
        <select v-model="f.difficulty" class="k-sel k-sel-violet">
          <option value="">💪 Difficulté</option>
          <option value="facile">Facile</option>
          <option value="moyen">Moyen</option>
          <option value="difficile">Difficile</option>
        </select>
        <select v-model="f.maxTime" class="k-sel k-sel-blue">
          <option value="">⏱️ Durée max</option>
          <option value="20">20 min</option>
          <option value="30">30 min</option>
          <option value="60">1 h</option>
          <option value="120">2 h</option>
        </select>
        <button class="k-fav" :class="{ on: f.favorites }" @click="f.favorites = !f.favorites">♥ Favoris</button>
        <button class="k-btn k-primary" @click="reset">↺ Réinitialiser</button>

        <!-- Sélecteur du mode d'affichage -->
        <div class="view-switch ml-auto" role="group" aria-label="Mode d'affichage">
          <button
            v-for="m in MODES"
            :key="m.id"
            type="button"
            class="view-btn"
            :class="{ on: viewMode === m.id }"
            :title="m.label"
            :aria-label="m.label"
            :aria-pressed="viewMode === m.id"
            @click="viewMode = m.id"
          >
            {{ m.icon }}
          </button>
        </div>
      </div>
    </div>

    <p v-if="loading" class="k-muted">Chargement…</p>
    <div v-else-if="!recipes.length" class="k-card k-muted p-8 text-center">
      Aucune recette ne correspond. Essaie de réinitialiser les filtres ou importe des recettes.
    </div>

    <div v-else class="recipes-grid" :class="`mode-${viewMode}`">
      <RouterLink
        v-for="r in recipes"
        :key="r.id"
        :to="`/recette/${r.id}`"
        class="k-card recipe-item overflow-hidden transition hover:-translate-y-1"
        style="text-decoration: none; color: inherit"
      >
        <div class="recipe-thumb relative" style="background: linear-gradient(135deg, var(--g1), var(--g2))">
          <img v-if="r.image" :src="r.image" :alt="r.title" loading="lazy" class="h-full w-full object-cover" />
          <div v-else class="recipe-placeholder flex h-full items-center justify-center">🍽️</div>
          <button class="fav-btn absolute cursor-pointer rounded-full border-0 bg-white/90 shadow" @click="toggleFav(r, $event)">
            {{ r.is_favorite ? '❤️' : '🤍' }}
          </button>
        </div>
        <div class="recipe-body">
          <h3 class="recipe-title font-semibold leading-snug">{{ r.title }}</h3>
          <div class="recipe-tags flex flex-wrap gap-1.5">
            <span v-if="r.category" class="k-tag k-tag-cat">{{ r.category }}</span>
            <span v-if="r.diet" class="k-tag k-tag-diet">{{ r.diet }}</span>
            <span class="k-tag k-tag-time">⏱ {{ (r.prep_minutes || 0) + (r.cook_minutes || 0) }} min</span>
            <span v-if="r.difficulty" class="k-tag" :class="diffClass(r.difficulty)">{{ r.difficulty }}</span>
          </div>
        </div>
      </RouterLink>
    </div>
  </div>
</template>

<style scoped>
/* Sélecteur de mode */
.view-switch {
  display: inline-flex;
  overflow: hidden;
  border: 1px solid var(--bd, #d6d3d1);
  border-radius: 0.6rem;
}
.view-btn {
  padding: 0.35rem 0.75rem;
  font-size: 1.1rem;
  line-height: 1.2;
  cursor: pointer;
  border: 0;
  background: transparent;
  color: inherit;
  opacity: 0.6;
  transition: background 0.15s, opacity 0.15s;
}
.view-btn + .view-btn {
  border-left: 1px solid var(--bd, #d6d3d1);
}
.view-btn:hover {
  opacity: 1;
}
.view-btn.on {
  opacity: 1;
  background: rgba(127, 127, 127, 0.2);
  font-weight: 700;
}

/* Grille commune */
.recipes-grid {
  display: grid;
  gap: 1rem;
}
.recipe-thumb {
  overflow: hidden;
}
.fav-btn {
  right: 0.5rem;
  top: 0.5rem;
  padding: 0.15rem 0.5rem;
  font-size: 1.1rem;
}

/* ---- Grosses icônes ---- */
.mode-large {
  grid-template-columns: repeat(1, minmax(0, 1fr));
}
@media (min-width: 640px) {
  .mode-large {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.mode-large .recipe-thumb {
  aspect-ratio: 4 / 3;
}
.mode-large .recipe-placeholder {
  font-size: 4rem;
}
.mode-large .recipe-body {
  padding: 1rem;
}
.mode-large .recipe-title {
  margin-bottom: 0.5rem;
  font-size: 1.1rem;
}

/* ---- Petites vignettes ---- */
.mode-small {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}
@media (min-width: 640px) {
  .mode-small {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
@media (min-width: 1024px) {
  .mode-small {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
}
.mode-small .recipe-thumb {
  aspect-ratio: 1 / 1;
}
.mode-small .recipe-placeholder {
  font-size: 2rem;
}
.mode-small .recipe-body {
  padding: 0.5rem 0.6rem;
}
.mode-small .recipe-title {
  display: -webkit-box;
  overflow: hidden;
  font-size: 0.8rem;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.mode-small .recipe-tags {
  display: none;
}
.mode-small .fav-btn {
  right: 0.25rem;
  top: 0.25rem;
  padding: 0.05rem 0.3rem;
  font-size: 0.85rem;
}

/* ---- Liste ---- */
.mode-list {
  grid-template-columns: 1fr;
  gap: 0.5rem;
}
.mode-list .recipe-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
.mode-list .recipe-thumb {
  width: 5rem;
  height: 5rem;
  flex: none;
}
.mode-list .recipe-placeholder {
  font-size: 1.8rem;
}
.mode-list .recipe-body {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem 1rem;
  padding: 0.4rem 0.75rem 0.4rem 0;
}
.mode-list .recipe-title {
  font-size: 1rem;
}
.mode-list .fav-btn {
  right: 0.2rem;
  top: 0.2rem;
  padding: 0 0.3rem;
  font-size: 0.8rem;
}
</style>
