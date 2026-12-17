<script setup>
import { ref, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { api } from '../api.js';

const router = useRouter();
const route = useRoute();

const sharedUrl = ref('');
const message = ref('Lecture du lien partagé…');
const state = ref('loading'); // loading | ok | error
const recipeId = ref(null);
const detail = ref('');

/* Extrait un lien http(s) depuis les paramètres envoyés par le partage du téléphone.
   iPhone et Android placent le lien dans url, text ou title selon l'application. */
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
  return e?.status === 401 || e?.response?.status === 401 || /401|non connect|unauthor/i.test(String(e?.message || ''));
}

function goToList() {
  router.replace('/');
}

function openRecipe(id) {
  router.replace('/recette/' + id);
}

async function importLink() {
  state.value = 'loading';
  message.value = 'Import en cours… cela peut prendre une minute (vidéo, transcription, IA).';
  try {
    const res = await api.post('/api/admin/save-link', { url: sharedUrl.value });
    const data = res?.data ?? res;
    if (data?.ok) {
      recipeId.value = data.id;
      state.value = 'ok';
      message.value = data.auto
        ? `Recette « ${data.title} » créée.`
        : `Lien enregistré : « ${data.title} ». Les ingrédients sont à compléter à la main.`;
      detail.value = data.note || '';
      // Retour automatique à la page des recettes
      setTimeout(goToList, 1500);
    } else {
      state.value = 'error';
      message.value = data?.reason || 'Import impossible.';
      if (data?.id) recipeId.value = data.id;
    }
  } catch (e) {
    if (isAuthError(e)) {
      sessionStorage.setItem('pending-share', sharedUrl.value);
      router.replace('/login');
      return;
    }
    state.value = 'error';
    message.value = e?.message || 'Erreur pendant l’import.';
  }
}

onMounted(async () => {
  sharedUrl.value = extractUrl() || sessionStorage.getItem('pending-share') || '';
  sessionStorage.removeItem('pending-share');

  if (!sharedUrl.value) {
    state.value = 'error';
    message.value = 'Aucun lien reçu.';
    setTimeout(goToList, 1500);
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
      <button class="k-btn" @click="goToList">Retour aux recettes</button>
    </div>
  </div>
</template>
