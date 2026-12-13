<script setup>
import { ref, onMounted } from 'vue';
import { api } from '../api.js';

const props = defineProps({ id: String });
const r = ref(null);
const error = ref('');

onMounted(async () => {
  try {
    r.value = await api.get(`/api/recipes/${props.id}`);
  } catch (e) {
    error.value = e.message;
  }
});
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
          <h2 class="mb-3 font-semibold">Ingrédients ({{ r.servings }} pers.)</h2>
          <ul class="space-y-1.5 text-sm">
            <li v-for="i in r.ingredients" :key="i.id">{{ i.qty ?? '' }} {{ i.unit }} {{ i.name }}</li>
          </ul>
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
