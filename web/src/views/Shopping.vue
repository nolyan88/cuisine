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
      <!-- Un cadre par rayon, une couleur différente (palette qui tourne) -->
      <section
        v-for="([aisle, list], idx) in byAisle"
        :key="aisle"
        class="s-frame"
        :class="'s-c' + (idx % 6)"
      >
        <h2 class="s-title">{{ aisle }}</h2>
        <ul class="space-y-2 text-sm">
          <li v-for="i in list" :key="i.id">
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
/* Palette dérivée du thème : --c = couleur forte, --bg = fond du cadre, --bd = bordure.
   Les 6 couleurs sont tirées des couleurs du thème (principale, secondaire, cadres, boutons). */
.s-c0 { --base: var(--frame1); }
.s-c1 { --base: var(--frame2); }
.s-c2 { --base: var(--g1); }
.s-c3 { --base: var(--g2); }
.s-c4 { --base: var(--btn-courses-to); }
.s-c5 { --base: var(--btn-import-from); }

.s-frame {
  --c: var(--base);
  --bg: color-mix(in srgb, var(--base) 10%, var(--surface));
  --bd: color-mix(in srgb, var(--base) 45%, var(--surface));
  border: 2px solid var(--bd);
  border-top: 6px solid var(--c);
  border-radius: var(--radius);
  padding: 1.25rem;
  background: var(--bg);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.06);
}
.s-title {
  margin-bottom: 0.75rem;
  font-weight: 700;
  color: var(--c);
}

.s-line {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.75rem;
  padding: 0.65rem 0.75rem;
  text-align: left;
  color: var(--text);
  border: 1px solid var(--bd);
  border-radius: calc(var(--radius) * 0.75);
  background: var(--surface);
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, transform 0.05s;
}
.s-line:hover { border-color: var(--c); }
.s-line:active { transform: scale(0.99); }
.s-text { flex: 1; }

.s-check {
  display: inline-flex;
  height: 1.4rem;
  width: 1.4rem;
  flex: none;
  align-items: center;
  justify-content: center;
  border: 2px solid var(--c);
  border-radius: 0.4rem;
  font-weight: 700;
  color: #fff;
  background: var(--surface);
}

.s-line-done { background: var(--bg); border-color: var(--c); }
.s-line-done .s-check { background: var(--c); }
.s-line-done .s-text { text-decoration: line-through; opacity: 0.6; }
</style><script setup>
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
      <!-- Un cadre par rayon, une couleur différente (palette qui tourne) -->
      <section
        v-for="([aisle, list], idx) in byAisle"
        :key="aisle"
        class="s-frame"
        :class="'s-c' + (idx % 6)"
      >
        <h2 class="s-title">{{ aisle }}</h2>
        <ul class="space-y-2 text-sm">
          <li v-for="i in list" :key="i.id">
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
/* Palette : --c = couleur forte, --bg = fond du cadre, --bd = bordure */
.s-c0 { --c: #ea580c; --bg: #fff7ed; --bd: #fdba74; }
.s-c1 { --c: #2563eb; --bg: #eff6ff; --bd: #93c5fd; }
.s-c2 { --c: #16a34a; --bg: #f0fdf4; --bd: #86efac; }
.s-c3 { --c: #9333ea; --bg: #faf5ff; --bd: #d8b4fe; }
.s-c4 { --c: #e11d48; --bg: #fff1f2; --bd: #fda4af; }
.s-c5 { --c: #0d9488; --bg: #f0fdfa; --bd: #5eead4; }

.s-frame {
  border: 2px solid var(--bd);
  border-top: 6px solid var(--c);
  border-radius: 1rem;
  padding: 1.25rem;
  background: var(--bg);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.06);
}
.s-title {
  margin-bottom: 0.75rem;
  font-weight: 700;
  color: var(--c);
}

.s-line {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.75rem;
  padding: 0.65rem 0.75rem;
  text-align: left;
  border: 1px solid var(--bd);
  border-radius: 0.75rem;
  background: #fff;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, transform 0.05s;
}
.s-line:hover { border-color: var(--c); }
.s-line:active { transform: scale(0.99); }
.s-text { flex: 1; }

.s-check {
  display: inline-flex;
  height: 1.4rem;
  width: 1.4rem;
  flex: none;
  align-items: center;
  justify-content: center;
  border: 2px solid var(--c);
  border-radius: 0.4rem;
  font-weight: 700;
  color: #fff;
  background: #fff;
}

.s-line-done { background: var(--bg); border-color: var(--c); }
.s-line-done .s-check { background: var(--c); }
.s-line-done .s-text { text-decoration: line-through; opacity: 0.6; }
</style>
