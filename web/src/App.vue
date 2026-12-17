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
      <div class="app-top">
        <RouterLink to="/" class="app-logo text-xl font-extrabold k-grad-text">🍳 Cuisine</RouterLink>
        <div class="app-user">
          <span class="app-username px-1 text-sm font-medium">{{ session.user.username }}</span>
          <button class="k-btn k-soft" @click="out">Déconnexion</button>
        </div>
      </div>

      <nav class="app-nav">
        <RouterLink to="/courses" class="k-btn k-btn-courses" :style="btnStyle('courses')">🛒 Courses</RouterLink>
        <button type="button" class="k-btn k-btn-import" :style="btnStyle('import')" @click="openImport">⬇️ Import</button>
        <RouterLink to="/parametres" class="k-btn k-btn-params" :style="btnStyle('params')">🎨 Paramètres</RouterLink>
        <RouterLink to="/admin" class="k-btn k-soft">⚙️ Admin</RouterLink>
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
    <div class="card import-card w-full max-w-lg space-y-4 bg-white p-6">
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
        class="input import-input w-full"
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
/* Mobile : barre horizontale en haut */
.app-shell {
  display: block;
  min-height: 100vh;
  min-height: 100dvh;
}
.app-side {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: calc(0.6rem + env(safe-area-inset-top)) calc(0.75rem + env(safe-area-inset-right)) 0.6rem
    calc(0.75rem + env(safe-area-inset-left));
}
.app-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}
.app-nav {
  display: flex;
  flex-wrap: nowrap;
  gap: 0.5rem;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
  padding-bottom: 2px;
}
.app-nav::-webkit-scrollbar {
  display: none;
}
.app-nav :deep(.k-btn) {
  flex: none;
  white-space: nowrap;
}
.app-user {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
}
.app-username {
  max-width: 7rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.app-main {
  margin: 0 auto;
  width: 100%;
  max-width: 72rem;
  padding: 1rem calc(0.75rem + env(safe-area-inset-right)) calc(1.5rem + env(safe-area-inset-bottom))
    calc(0.75rem + env(safe-area-inset-left));
  overflow-x: hidden;
}
.import-card {
  max-height: 90vh;
  max-height: 90dvh;
  overflow-y: auto;
}
.import-input {
  font-size: 16px; /* évite le zoom automatique sur iPhone */
}

/* Ordinateur : barre latérale à gauche */
@media (min-width: 768px) {
  .app-shell {
    display: flex;
  }
  .app-side {
    position: sticky;
    top: 0;
    height: 100vh;
    width: 13rem;
    flex: none;
    flex-direction: column;
    align-items: stretch;
    gap: 1rem;
    padding: 1.25rem 0.9rem;
    overflow-y: auto;
  }
  .app-top {
    flex-direction: column;
    align-items: stretch;
    gap: 1rem;
    order: 0;
  }
  .app-logo {
    padding: 0 0.25rem;
  }
  .app-nav {
    flex: 1;
    flex-direction: column;
    overflow: visible;
  }
  .app-nav :deep(.k-btn) {
    width: 100%;
    justify-content: flex-start;
  }
  .app-user {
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
