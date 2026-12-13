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
watch(f, () => { clearTimeout(t); t = setTimeout(load, 250); });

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
</script>

<template>
  <div class="space-y-5">
    <div class="card space-y-3 p-4">
      <input v-model="f.q" class="input w-full" placeholder="Rechercher une recette…" />
      <div class="grid grid-cols-2 items-center gap-2 md:grid-cols-3 lg:grid-cols-6">
        <select v-model="f.category" class="input w-full">
          <option value="">Toutes catégories</option>
          <option v-for="c in filters.categories" :key="c" :value="c">{{ c }}</option>
        </select>
        <select v-model="f.diet" class="input w-full">
          <option value="">Tous régimes</option>
          <option v-for="d in filters.diets" :key="d" :value="d">{{ d }}</option>
        </select>
        <select v-model="f.difficulty" class="input w-full">
          <option value="">Difficulté</option>
          <option value="facile">Facile</option>
          <option value="moyen">Moyen</option>
          <option value="difficile">Difficile</option>
        </select>
        <select v-model="f.maxTime" class="input w-full">
          <option value="">Durée max</option>
          <option value="20">20 min</option>
          <option value="30">30 min</option>
          <option value="60">1 h</option>
          <option value="120">2 h</option>
        </select>
        <button class="chip w-full justify-center" :class="{ 'chip-on': f.favorites }" @click="f.favorites = !f.favorites">♥ Favoris</button>
        <button class="btn-ghost w-full" @click="reset">Réinitialiser</button>
      </div>
    </div>

    <p v-if="loading" class="text-stone-500">Chargement…</p>
    <div v-else-if="!recipes.length" class="card p-8 text-center text-stone-500">
      Aucune recette pour le moment. L'import depuis les sites arrive à une prochaine étape.
    </div>

    <div v-else class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <RouterLink v-for="r in recipes" :key="r.id" :to="`/recette/${r.id}`" class="card group overflow-hidden transition hover:shadow-lg">
        <div class="relative aspect-[4/3] bg-stone-100">
          <img v-if="r.image" :src="r.image" :alt="r.title" loading="lazy" class="h-full w-full object-cover" />
          <div v-else class="flex h-full items-center justify-center text-4xl">🍽️</div>
          <button class="absolute right-2 top-2 rounded-full bg-white/90 px-2 py-1 text-lg shadow" @click="toggleFav(r, $event)">
            {{ r.is_favorite ? '❤️' : '🤍' }}
          </button>
        </div>
        <div class="space-y-2 p-4">
          <h3 class="font-semibold leading-snug">{{ r.title }}</h3>
          <div class="flex flex-wrap gap-1.5 text-xs text-stone-500">
            <span v-if="r.category" class="chip">{{ r.category }}</span>
            <span v-if="r.diet" class="chip">{{ r.diet }}</span>
            <span class="chip">⏱ {{ (r.prep_minutes || 0) + (r.cook_minutes || 0) }} min</span>
            <span class="chip">{{ r.difficulty }}</span>
          </div>
        </div>
      </RouterLink>
    </div>
  </div>
</template>
