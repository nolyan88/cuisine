<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { session, loadSession, doLogout } from './session.js';
import { theme, loadTheme } from './theme.js';
import { api } from './api.js';

// Charge les réglages enregistrés dès le démarrage
loadTheme();

const router = useRouter();
onMounted(async () => {
  await loadSession();
  if (!session.user) router.replace('/login');
});

async function out() {
  await doLogout();
  router.replace('/login');
}

// Couleurs des boutons, appliquées directement (mise à jour en direct)
function btnStyle(id) {
  const b = theme.buttons?.[id];
  if (!b) return {};
  return {
    background: `linear-gradient(135deg, ${b.from}, ${b.to})`,
    boxShadow: `0 6px 16px ${b.from}59`,
  };
}

// ---- Fenêtre d'import (lien ou vidéo) ----
const showImport = ref(false);
const importUrl = ref('');
const importing = ref(false);
const importMsg = ref('');
const importOk = ref(false);

function openImport() {
  importUrl.value = '';
  importMsg.value = '';
  importOk.value = false;
  showImport.value = true;
}

function closeImport() {
  if (importing.value) return;
  showImport.value = false;
}

async function finishImport(r, okText) {
  if (r.ok) {
    importOk.value = true;
    importMsg.value = `✅ ${okText} : ${r.title}`;
    window.dispatchEvent(new CustomEvent('recipes-changed'));
    setTimeout(() => {
      showImport.value = false;
      router.push('/');
    }, 900);
  } else {
    importOk.value = false;
    importMsg.value = `⚠️ ${r.reason || 'Import impossible'}`;
  }
}

async function doImport() {
  const u = importUrl.value.trim();
  if (!u || importing.value) return;
  importing.value = true;
  importOk.value = false;
  importMsg.value = 'Import en cours…';
  try {
    const r = await api.post('/api/admin/import-url', { url: u });
    await finishImport(r, 'Importée');
  } catch (e) {
    importMsg.value = '⚠️ ' + (e.message || 'Erreur');
  }
  importing.value = false;
}

async function doSaveLink() {
  const u = importUrl.value.trim();
  if (!u || importing.value) return;
  importing.value = true;
  importOk.value = false;
  importMsg.value = 'Enregistrement du lien…';
  try {
    const r = await api.post('/api/admin/save-link', { url: u });
    await finishImport(r, 'Lien enregistré');
  } catch (e) {
    importMsg.value = '⚠️ ' + (e.message || 'Erreur');
  }
  importing.value = false;
}
</script>

<template>
  <header v-if="session.user" class="k-header sticky top-0 z-20">
    <div class="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3">
      <RouterLink to="/" class="text-xl font-extrabold k-grad-text">🍳 Cuisine</RouterLink>
      <div class="flex-1"></div>
      <RouterLink to="/courses" class="k-btn k-btn-courses" :style="btnStyle('courses')">🛒 Courses</RouterLink>
      <button type="button" class="k-btn k-btn-import" :style="btnStyle('import')" @click="openImport">⬇️ Import</button>
      <RouterLink to="/admin" class="k-btn k-soft">⚙️ Admin</RouterLink>
      <RouterLink to="/parametres" class="k-btn k-btn-params" :style="btnStyle('params')">🎨 Paramètres</RouterLink>
      <span class="hidden px-1 text-sm font-medium sm:inline">{{ session.user.username }}</span>
      <button class="k-btn k-soft" @click="out">Déconnexion</button>
    </div>
  </header>

  <main class="mx-auto max-w-6xl px-4 py-6">
    <RouterView v-if="session.ready" />
  </main>

  <!-- Fenêtre d'import -->
  <div
    v-if="showImport"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    @click.self="closeImport"
  >
    <div class="card w-full max-w-lg space-y-4 bg-white p-6">
      <div class="flex items-center justify-between">
        <h2 class="text-lg font-bold">Importer une recette</h2>
        <button class="btn-ghost" type="button" :disabled="importing" @click="closeImport">✕</button>
      </div>
      <p class="text-sm text-stone-500">
        Colle le lien d'un site de recettes ou d'une vidéo (TikTok, YouTube, Instagram).
        « Importer » analyse la légende avec l'IA. « Enregistrer sans IA » garde seulement le lien et la vidéo.
      </p>
      <input
        v-model="importUrl"
        class="input w-full"
        placeholder="https://…"
        autofocus
        :disabled="importing"
        @keyup.enter="doImport"
      />
      <p v-if="importMsg" class="text-sm" :class="importOk ? 'text-green-600' : ''">{{ importMsg }}</p>
      <div class="flex flex-wrap justify-end gap-2">
        <button class="btn-ghost" type="button" :disabled="importing" @click="closeImport">Annuler</button>
        <button class="btn-ghost" type="button" :disabled="importing" @click="doSaveLink">Enregistrer sans IA</button>
        <button class="btn-primary" type="button" :disabled="importing" @click="doImport">
          {{ importing ? 'Import en cours…' : 'Importer' }}
        </button>
      </div>
    </div>
  </div>
</template>
