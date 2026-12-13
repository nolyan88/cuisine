<script setup>
import { ref, reactive, onMounted, watch } from 'vue';
import { api } from '../api.js';

const recipes = ref([]);
const filters = ref({ categories: [], diets: [] });
const loading = ref(true);
const f = reactive({ q: '', category: '', diet: '', difficulty: '', maxTime: '', favorites: false });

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
      </div>
    </div>

    <p v-if="loading" class="k-muted">Chargement…</p>
    <div v-else-if="!recipes.length" class="k-card k-muted p-8 text-center">
      Aucune recette ne correspond. Essaie de réinitialiser les filtres ou importe des recettes.
    </div>

    <div v-else class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <RouterLink v-for="r in recipes" :key="r.id" :to="`/recette/${r.id}`" class="k-card overflow-hidden transition hover:-translate-y-1" style="text-decoration: none; color: inherit">
        <div class="relative" style="aspect-ratio: 4 / 3; background: linear-gradient(135deg, var(--g1), var(--g2))">
          <img v-if="r.image" :src="r.image" :alt="r.title" loading="lazy" class="h-full w-full object-cover" />
          <div v-else class="flex h-full items-center justify-center text-5xl">🍽️</div>
          <button class="absolute right-2 top-2 cursor-pointer rounded-full border-0 bg-white/90 px-2 py-1 text-lg shadow" @click="toggleFav(r, $event)">
            {{ r.is_favorite ? '❤️' : '🤍' }}
          </button>
        </div>
        <div class="space-y-2 p-4">
          <h3 class="font-semibold leading-snug">{{ r.title }}</h3>
          <div class="flex flex-wrap gap-1.5">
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
