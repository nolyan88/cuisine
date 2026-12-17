<script setup>
import { ref, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { api } from '../api.js';

const router = useRouter();
const route = useRoute();

const sharedUrl = ref('');
const message = ref('Lecture du lien partagé…');

/* Extrait un lien http(s) depuis les paramètres envoyés par le partage du téléphone */
function extractUrl() {
  const q = route.query;
  const candidates = [q.url, q.text, q.title].filter(Boolean).map(String);
  for (const c of candidates) {
    const m = c.match(/https?:\/\/[^\s]+/);
    if (m) return m[0];
  }
  return '';
}

onMounted(async () => {
  sharedUrl.value = extractUrl();

  if (!sharedUrl.value) {
    message.value = 'Aucun lien reçu. Retour à l’accueil…';
    setTimeout(() => router.replace('/'), 1500);
    return;
  }

  /* Vérifie que l'utilisateur est connecté */
  try {
    await api.get('/api/auth/me');
  } catch (e) {
    sessionStorage.setItem('pending-share', sharedUrl.value);
    router.replace('/login');
    return;
  }

  message.value = 'Lien reçu : ' + sharedUrl.value;
  /* TODO : appel d'import à brancher une fois le fichier serveur connu */
});
</script>

<template>
  <div class="k-card space-y-3 p-6 text-center">
    <h2 class="text-lg font-semibold">Partage de recette</h2>
    <p class="k-muted break-all">{{ message }}</p>
  </div>
</template>
