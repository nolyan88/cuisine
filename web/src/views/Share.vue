<script setup>
import { ref, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { api } from '../api.js';

const router = useRouter();
const route = useRoute();

const sharedUrl = ref('');
const message = ref('Lecture du lien partage...');
const state = ref('loading');
const recipeId = ref(null);
const detail = ref('');

function extractUrl() {
  const q = route.query;
  const candidates = [q.url, q.text, q.title].filter(Boolean).map(String);
  for (const c of candidates) {
    const m = c.match(/https?:\/\/[^\s]+/i);
    if (m) return m[0];
  }
  return '';
}

function isAuthError(e) {
  const msg = String((e && e.message) || '');
  return (
    (e && e.status === 401) ||
    (e && e.response && e.response.status === 401) ||
    /401|non connect|unauthor/i.test(msg)
  );
}

function openRecipe(id) {
  router.replace('/recette/' + id);
}

async function importLink() {
  state.value = 'loading';
  message.value = 'Import en cours... cela peut prendre une minute.';
  try {
    const res = await api.post('/api/admin/save-link', { url: sharedUrl.value });
    const data = (res && res.data) || res;
    if (data && data.ok) {
      recipeId.value = data.id;
      state.value = 'ok';
      if (data.auto) {
        message.value = 'Recette creee : ' + data.title;
      } else {
        message.value = 'Lien enregistre : ' + data.title + '. Ingredients a completer a la main.';
      }
      detail.value = data.note || '';
      if (data.auto) setTimeout(() => openRecipe(data.id), 1500);
    } else {
      state.value = 'error';
      message.value = (data && data.reason) || 'Import impossible.';
      if (data && data.id) recipeId.value = data.id;
    }
  } catch (e) {
    if (isAuthError(e)) {
      sessionStorage.setItem('pending-share', sharedUrl.value);
      router.replace('/login');
      return;
    }
    state.value = 'error';
    message.value = (e && e.message) || 'Erreur pendant import.';
  }
}

onMounted(async () => {
  sharedUrl.value = extractUrl() || sessionStorage.getItem('pending-share') || '';
  sessionStorage.removeItem('pending-share');

  if (!sharedUrl.value) {
    state.value = 'error';
    message.value = 'Aucun lien recu.';
    setTimeout(() => router.replace('/'), 1500);
    return;
  }
  await importLink();
});
</script>

<template>
  <div class="k-card space-y-3 p-6 text-center">
    <h2 class="text-lg font-semibold">Partage de recette</h2>
    <p class="k-muted break-all text-sm">{{ sharedUrl }}</p>
    <p :class="state === 'error' ? 'text-red-600' : ''">{{ message }}</p>
    <p v-if="detail" class="k-muted text-xs">{{ detail }}</p>
    <div class="flex justify-center gap-2 pt-2">
      <button v-if="recipeId" class="k-btn" @click="openRecipe(recipeId)">Ouvrir la recette</button>
      <button v-if="state === 'error'" class="k-btn" @click="router.replace('/')">Accueil</button>
    </div>
  </div>
</template>
