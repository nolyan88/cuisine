<script setup>
import { ref, onMounted } from 'vue';
import { api } from '../api.js';

const props = defineProps({ id: String });
const r = ref(null);
const error = ref('');
const have = ref({});
const msg = ref('');

const norm = (s) => String(s || '').trim().toLowerCase();

onMounted(async () => {
  try {
    r.value = await api.get(`/api/recipes/${props.id}`);
    const pantry = await api.get('/api/pantry');
    const set = new Set(pantry);
    for (const i of r.value.ingredients) have.value[i.id] = set.has(norm(i.name));
  } catch (e) {
    error.value = e.message;
  }
});

async function toggle(i) {
  have.value[i.id] = !have.value[i.id];
}

async function remember(i) {
  if (have.value[i.id]) await api.post('/api/pantry', { name: i.name });
  else await api.post('/api/pantry/remove', { name: i.name });
}

async function addMissing() {
  const items = r.value.ingredients
    .filter((i) => !have.value[i.id])
    .map((i) => ({ name: i.name, qty: i.qty, unit: i.unit, aisle: i.aisle }));
  if (!items.length) {
    msg.value = 'Tu as déjà tout 🎉';
    return;
  }
  await api.post('/api/shopping/add', { items });
  msg.value = `✅ ${items.length} ingrédient(s) ajouté(s) à la liste de courses`;
}
</script>

<template>
  <div>
    <RouterLink to="/" class="text-sm text-stone-500 hover:underline">← Retour aux recettes</RouterLink>
    <p v-if="error" class="mt-4 text-red-600">{{ error }}</p>
    <article v-else-if="r" class="mt-4 space-y-6">
      <h1 class="text-3xl font-bold">{{ r.title }}</h1>
      <img v-if="r.image" :src="r.image" :alt="r.title" class="max-h-96 w-full rounded-2xl object-cover" />
      <p class="text-stone-600">{{ r.description }}</p>
      <div class="grid gap-6 md:grid-cols-3">
        <section class="card p-5 md:col-span-1">
          <h2 class="mb-1 font-semibold">Ingrédients ({{ r.servings }} pers.)</h2>
          <p class="mb-3 text-xs text-stone-500">Coche ce que tu as déjà à la maison.</p>
          <ul class="space-y-1.5 text-sm">
            <li v-for="i in r.ingredients" :key="i.id">
              <label class="flex cursor-pointer items-start gap-2">
                <input type="checkbox" class="mt-1" :checked="have[i.id]" @change="toggle(i); remember(i)" />
                <span :class="have[i.id] ? 'text-stone-400 line-through' : ''">{{ i.qty ?? '' }} {{ i.unit }} {{ i.name }}</span>
              </label>
            </li>
          </ul>
          <button class="btn mt-4 w-full" @click="addMissing">🛒 Ajouter le reste aux courses</button>
          <p v-if="msg" class="mt-2 text-sm">{{ msg }}
            <RouterLink to="/courses" class="text-brand-600 underline">Voir la liste</RouterLink>
          </p>
        </section>
        <section class="card p-5 md:col-span-2">
          <h2 class="mb-3 font-semibold">Préparation</h2>
          <ol class="space-y-3 text-sm">
            <li v-for="(s, n) in r.steps" :key="s.id" class="flex gap-3">
              <span class="font-bold text-brand-600">{{ n + 1 }}</span>
              <span>{{ s.text }}<em v-if="s.timer_seconds" class="ml-1 text-stone-400">({{ Math.round(s.timer_seconds / 60) }} min)</em></span>
            </li>
          </ol>
        </section>
      </div>
    </article>
  </div>
</template>
