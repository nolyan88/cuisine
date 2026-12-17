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
  <div :class="session.user ? 'app-shell' : ''">
    <!-- Barre latérale (barre horizontale sur mobile) -->
    <aside v-if="session.user" class="k-header app-side">
      <RouterLink to="/" class="app-logo text-xl font-extrabold k-grad-text">🍳 Cuisine</RouterLink>

      <div class="app-user">
        <span class="app-username text-sm font-medium">{{ session.user.username }}</span>
        <button class="k-btn k-soft" @click="out">Déconnexion</button>
      </div>

      <nav class="app-nav">
        <RouterLink to="/courses" class="k-btn k-btn-courses" :style="btnStyle('courses')">🛒 Courses</RouterLink>
        <button type="button" class="k-btn k-btn-import" :style="btnStyle('import')" @click="openImport">⬇️ Import</button>
        <RouterLink to="/parametres" class="k-btn k-btn-params" :style="btnStyle('params')">🎨 Paramètres</RouterLink>
      </nav>
    </aside>

    <main class="app-main">
      <RouterView v-if="session.ready" />
    </main>
  </div>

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

<style scoped>
/* ===== Mobile : barre en haut, 2 lignes bien alignées ===== */
.app-shell {
  display: block;
}
.app-side {
  position: sticky;
  top: 0;
  z-index: 20;
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: 0.6rem 0.75rem;
  padding: 0.7rem 0.9rem;
}
/* Ligne 1 : logo à gauche, utilisateur + déconnexion à droite */
.app-logo {
  grid-column: 1;
  grid-row: 1;
  white-space: nowrap;
}
.app-user {
  grid-column: 2;
  grid-row: 1;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.app-username {
  max-width: 6rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* Ligne 2 : 3 boutons de largeur égale */
.app-nav {
  grid-column: 1 / -1;
  grid-row: 2;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.5rem;
}
.app-nav :deep(.k-btn),
.app-user :deep(.k-btn) {
  justify-content: center;
  text-align: center;
  white-space: nowrap;
}
.app-nav :deep(.k-btn) {
  width: 100%;
  padding-left: 0.4rem;
  padding-right: 0.4rem;
  font-size: 0.85rem;
}
.app-main {
  margin: 0 auto;
  max-width: 72rem;
  padding: 1rem;
}

/* ===== Bureau : barre latérale à gauche ===== */
@media (min-width: 900px) {
  .app-shell {
    display: flex;
    min-height: 100vh;
  }
  .app-side {
    position: sticky;
    top: 0;
    height: 100vh;
    width: 13rem;
    flex: none;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 1rem;
    padding: 1.25rem 0.9rem;
    overflow-y: auto;
  }
  .app-logo {
    padding: 0 0.25rem;
  }
  .app-nav {
    order: 2;
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .app-nav :deep(.k-btn) {
    width: 100%;
    justify-content: flex-start;
    padding-left: 0.9rem;
    padding-right: 0.9rem;
    font-size: inherit;
  }
  .app-user {
    order: 3;
    flex-direction: column;
    align-items: stretch;
  }
  .app-username {
    max-width: none;
  }
  .app-user :deep(.k-btn) {
    width: 100%;
    justify-content: center;
  }
  .app-main {
    flex: 1;
    min-width: 0;
    margin: 0;
    max-width: none;
    padding: 1.5rem 2rem;
  }
}
</style>
