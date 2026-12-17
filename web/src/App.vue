<script setup>
import { ref, onMounted, computed } from 'vue';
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

// Couleurs de la fenêtre : reprend celles du bouton « Import » si personnalisées
const modalVars = computed(() => {
  const b = theme.buttons?.import;
  return {
    '--m-from': b?.from || '#f97316',
    '--m-to': b?.to || '#ec4899',
  };
});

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

async function pasteUrl() {
  try {
    const t = await navigator.clipboard.readText();
    if (t) importUrl.value = t.trim();
  } catch {
    // Presse-papiers non autorisé : l'utilisateur colle à la main
  }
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
    class="imp-overlay"
    :style="modalVars"
    @click.self="closeImport"
  >
    <div class="imp-card">
      <div class="imp-band"></div>

      <div class="imp-body">
        <!-- En-tête -->
        <div class="imp-head">
          <div class="imp-icon">🔗</div>
          <div class="imp-titles">
            <h2>Importer une recette</h2>
            <p>Un lien, et la recette est créée pour toi.</p>
          </div>
          <button class="imp-close" type="button" :disabled="importing" @click="closeImport" aria-label="Fermer">✕</button>
        </div>

        <!-- Plateformes acceptées -->
        <div class="imp-chips">
          <span class="imp-chip imp-tiktok">🎵 TikTok</span>
          <span class="imp-chip imp-youtube">▶️ YouTube</span>
          <span class="imp-chip imp-insta">📸 Instagram</span>
          <span class="imp-chip imp-web">🌐 Sites de recettes</span>
        </div>

        <!-- Cadre pour l'URL -->
        <label class="imp-field" :class="{ 'imp-field-off': importing }">
          <span class="imp-field-label">Lien de la recette ou de la vidéo</span>
          <div class="imp-input-row">
            <span class="imp-input-ico">🔗</span>
            <input
              v-model="importUrl"
              class="imp-input"
              placeholder="https://…"
              autofocus
              :disabled="importing"
              @keyup.enter="doImport"
            />
            <button type="button" class="imp-paste" :disabled="importing" @click="pasteUrl">📋 Coller</button>
          </div>
        </label>

        <!-- Explication des deux modes -->
        <div class="imp-modes">
          <div class="imp-mode">
            <strong>✨ Importer</strong>
            <span>Analyse la légende avec l'IA et remplit ingrédients et étapes.</span>
          </div>
          <div class="imp-mode">
            <strong>💾 Sans IA</strong>
            <span>Garde seulement le lien et la vidéo.</span>
          </div>
        </div>

        <!-- Message d'état -->
        <div v-if="importMsg" class="imp-msg" :class="importOk ? 'imp-msg-ok' : importing ? 'imp-msg-wait' : 'imp-msg-err'">
          <span v-if="importing" class="imp-spin"></span>
          <span>{{ importMsg }}</span>
        </div>

        <!-- Boutons -->
        <div class="imp-actions">
          <button class="imp-btn imp-btn-ghost" type="button" :disabled="importing" @click="closeImport">Annuler</button>
          <button class="imp-btn imp-btn-soft" type="button" :disabled="importing || !importUrl.trim()" @click="doSaveLink">
            💾 Enregistrer sans IA
          </button>
          <button class="imp-btn imp-btn-main" type="button" :disabled="importing || !importUrl.trim()" @click="doImport">
            {{ importing ? 'Import en cours…' : '✨ Importer' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.imp-overlay {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(30, 20, 40, 0.45);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}

.imp-card {
  width: 100%;
  max-width: 560px;
  overflow: hidden;
  border-radius: 24px;
  background: #fff;
  box-shadow: 0 30px 80px rgba(30, 20, 40, 0.35);
  animation: imp-pop 0.18s ease-out;
}
@keyframes imp-pop {
  from { opacity: 0; transform: translateY(8px) scale(0.97); }
  to { opacity: 1; transform: none; }
}

.imp-band {
  height: 8px;
  background: linear-gradient(90deg, var(--m-from), var(--m-to));
}

.imp-body {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 24px;
}

/* En-tête */
.imp-head {
  display: flex;
  align-items: center;
  gap: 14px;
}
.imp-icon {
  display: flex;
  height: 48px;
  width: 48px;
  flex: none;
  align-items: center;
  justify-content: center;
  border-radius: 16px;
  font-size: 22px;
  background: linear-gradient(135deg, var(--m-from), var(--m-to));
  box-shadow: 0 8px 20px color-mix(in srgb, var(--m-from) 35%, transparent);
}
.imp-titles { flex: 1; min-width: 0; }
.imp-titles h2 {
  margin: 0;
  font-size: 19px;
  font-weight: 800;
  color: #1c1917;
}
.imp-titles p {
  margin: 2px 0 0;
  font-size: 13px;
  color: #78716c;
}
.imp-close {
  height: 36px;
  width: 36px;
  flex: none;
  border: 0;
  border-radius: 12px;
  background: #f5f5f4;
  color: #57534e;
  font-size: 15px;
  cursor: pointer;
  transition: background 0.15s;
}
.imp-close:hover:not(:disabled) { background: #e7e5e4; }
.imp-close:disabled { opacity: 0.5; cursor: not-allowed; }

/* Pastilles */
.imp-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.imp-chip {
  border-radius: 999px;
  padding: 5px 12px;
  font-size: 12px;
  font-weight: 600;
}
.imp-tiktok { background: #fce7f3; color: #be185d; }
.imp-youtube { background: #fee2e2; color: #b91c1c; }
.imp-insta { background: #ede9fe; color: #6d28d9; }
.imp-web { background: #dcfce7; color: #15803d; }

/* Cadre URL */
.imp-field { display: block; }
.imp-field-label {
  display: block;
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 700;
  color: #44403c;
}
.imp-input-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 6px 6px 14px;
  border: 2px solid #e7e5e4;
  border-radius: 16px;
  background: #fafaf9;
  transition: border-color 0.15s, box-shadow 0.15s, background 0.15s;
}
.imp-input-row:focus-within {
  border-color: var(--m-from);
  background: #fff;
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--m-from) 18%, transparent);
}
.imp-field-off .imp-input-row { opacity: 0.6; }
.imp-input-ico { font-size: 16px; opacity: 0.7; }
.imp-input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  padding: 10px 0;
  font-size: 15px;
  color: #1c1917;
  outline: none;
}
.imp-input::placeholder { color: #a8a29e; }
.imp-paste {
  flex: none;
  border: 0;
  border-radius: 12px;
  padding: 9px 14px;
  font-size: 13px;
  font-weight: 700;
  color: #44403c;
  background: #f0eeec;
  cursor: pointer;
  transition: background 0.15s;
}
.imp-paste:hover:not(:disabled) { background: #e7e5e4; }
.imp-paste:disabled { opacity: 0.5; cursor: not-allowed; }

/* Explication des modes */
.imp-modes {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.imp-mode {
  display: flex;
  flex-direction: column;
  gap: 3px;
  border-radius: 14px;
  padding: 10px 12px;
  font-size: 12px;
  line-height: 1.35;
  color: #57534e;
  background: #fafaf9;
  border: 1px solid #f0eeec;
}
.imp-mode strong { font-size: 13px; color: #1c1917; }
@media (max-width: 480px) {
  .imp-modes { grid-template-columns: 1fr; }
}

/* Message d'état */
.imp-msg {
  display: flex;
  align-items: center;
  gap: 10px;
  border-radius: 14px;
  padding: 12px 14px;
  font-size: 14px;
  font-weight: 600;
}
.imp-msg-ok { background: #dcfce7; color: #166534; }
.imp-msg-err { background: #fee2e2; color: #991b1b; }
.imp-msg-wait { background: #fef3c7; color: #92400e; }
.imp-spin {
  height: 16px;
  width: 16px;
  flex: none;
  border: 2.5px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: imp-rot 0.7s linear infinite;
}
@keyframes imp-rot { to { transform: rotate(360deg); } }

/* Boutons */
.imp-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
}
.imp-btn {
  border: 0;
  border-radius: 14px;
  padding: 11px 18px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.1s, box-shadow 0.15s, background 0.15s;
}
.imp-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.imp-btn:active:not(:disabled) { transform: scale(0.97); }
.imp-btn-ghost { background: transparent; color: #78716c; }
.imp-btn-ghost:hover:not(:disabled) { background: #f5f5f4; }
.imp-btn-soft {
  background: color-mix(in srgb, var(--m-from) 12%, white);
  color: #44403c;
}
.imp-btn-soft:hover:not(:disabled) {
  background: color-mix(in srgb, var(--m-from) 22%, white);
}
.imp-btn-main {
  color: #fff;
  background: linear-gradient(135deg, var(--m-from), var(--m-to));
  box-shadow: 0 8px 20px color-mix(in srgb, var(--m-from) 40%, transparent);
}
.imp-btn-main:hover:not(:disabled) {
  box-shadow: 0 10px 26px color-mix(in srgb, var(--m-from) 55%, transparent);
}
</style>
