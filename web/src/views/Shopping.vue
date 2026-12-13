<script setup>
import { ref, computed, onMounted } from 'vue';
import { api } from '../api.js';

const items = ref([]);

async function load() {
  items.value = await api.get('/api/shopping');
}
onMounted(load);

const byAisle = computed(() => {
  const g = {};
  for (const i of items.value) (g[i.aisle || 'Divers'] ||= []).push(i);
  return Object.entries(g).sort(([a], [b]) => a.localeCompare(b));
});

async function toggle(i) {
  i.checked = i.checked ? 0 : 1;
  await api.put(`/api/shopping/${i.id}`, { checked: !!i.checked });
}
async function clearChecked() {
  await api.post('/api/shopping/clear-checked');
  await load();
}
async function clearAll() {
  if (!confirm('Vider toute la liste ?')) return;
  await api.post('/api/shopping/clear');
  await load();
}
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h1 class="text-2xl font-bold">🛒 Liste de courses</h1>
      <div class="flex gap-2">
        <button class="btn-ghost" @click="clearChecked">Retirer les cochés</button>
        <button class="btn-ghost" @click="clearAll">Tout vider</button>
      </div>
    </div>

    <div v-if="!items.length" class="card p-8 text-center text-stone-500">
      Ta liste est vide. Ouvre une recette, coche ce que tu as, puis « Ajouter le reste aux courses ».
    </div>

    <div v-else class="grid gap-4 sm:grid-cols-2">
      <section v-for="[aisle, list] in byAisle" :key="aisle" class="card p-4">
        <h2 class="mb-2 font-semibold text-brand-600">{{ aisle }}</h2>
        <ul class="space-y-1.5 text-sm">
          <li v-for="i in list" :key="i.id">
            <label class="flex cursor-pointer items-start gap-2">
              <input type="checkbox" class="mt-1" :checked="!!i.checked" @change="toggle(i)" />
              <span :class="i.checked ? 'text-stone-400 line-through' : ''">{{ i.qty ?? '' }} {{ i.unit }} {{ i.name }}</span>
            </label>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>
