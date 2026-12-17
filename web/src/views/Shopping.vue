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

const total = computed(() => items.value.length);
const doneCount = computed(() => items.value.filter((i) => i.checked).length);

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
      <div>
        <h1 class="text-2xl font-bold">🛒 Liste de courses</h1>
        <p v-if="total" class="text-sm k-muted">{{ doneCount }}/{{ total }} articles pris</p>
      </div>
      <div class="flex gap-2">
        <button class="k-btn k-btn-reset k-btn-sm" @click="clearChecked">Retirer les cochés</button>
        <button class="k-btn k-btn-delete k-btn-sm" @click="clearAll">Tout vider</button>
      </div>
    </div>

    <div v-if="!items.length" class="k-section k-section-ing k-muted p-8 text-center">
      Ta liste est vide. Ouvre une recette, coche ce que tu as, puis « Ajouter le reste aux courses ».
    </div>

    <div v-else class="grid gap-4 sm:grid-cols-2">
      <!-- Un cadre par rayon -->
      <section v-for="[aisle, list] in byAisle" :key="aisle" class="k-section k-section-ing s-frame">
        <h2 class="k-section-title">{{ aisle }}</h2>
        <ul class="space-y-2 text-sm">
          <li v-for="i in list" :key="i.id">
            <!-- Chaque ligne est un bouton -->
            <button
              type="button"
              class="s-line"
              :class="i.checked ? 's-line-done' : ''"
              :aria-pressed="!!i.checked"
              @click="toggle(i)"
            >
              <span class="s-check">{{ i.checked ? '✓' : '' }}</span>
              <span class="s-text">{{ i.qty ?? '' }} {{ i.unit }} {{ i.name }}</span>
            </button>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>

<style scoped>
/* Cadre d'un rayon */
.s-frame {
  border: 1px solid rgba(0, 0, 0, 0.1);
  border-radius: 1rem;
  padding: 1.25rem;
  background: rgba(255, 255, 255, 0.7);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.06);
}

/* Ligne = bouton pleine largeur */
.s-line {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.75rem;
  padding: 0.65rem 0.75rem;
  text-align: left;
  border: 1px solid rgba(0, 0, 0, 0.12);
  border-radius: 0.75rem;
  background: #fff;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, transform 0.05s;
}
.s-line:hover {
  border-color: rgba(0, 0, 0, 0.3);
}
.s-line:active {
  transform: scale(0.99);
}
.s-text {
  flex: 1;
}

/* Pastille case */
.s-check {
  display: inline-flex;
  height: 1.4rem;
  width: 1.4rem;
  flex: none;
  align-items: center;
  justify-content: center;
  border: 2px solid #9ca3af;
  border-radius: 0.4rem;
  font-weight: 700;
  color: #fff;
  background: #fff;
}

/* Article pris */
.s-line-done {
  background: #ecfdf5;
  border-color: #34d399;
}
.s-line-done .s-check {
  background: #10b981;
  border-color: #10b981;
}
.s-line-done .s-text {
  text-decoration: line-through;
  opacity: 0.6;
}
</style>
