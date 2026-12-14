<script setup>
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { session, loadSession, doLogout } from './session.js';
import { theme, loadTheme } from './theme.js';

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
</script>

<template>
  <header v-if="session.user" class="k-header sticky top-0 z-20">
    <div class="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3">
      <RouterLink to="/" class="text-xl font-extrabold k-grad-text">🍳 Cuisine</RouterLink>
      <div class="flex-1"></div>
      <RouterLink to="/courses" class="k-btn k-btn-courses" :style="btnStyle('courses')">🛒 Courses</RouterLink>
      <RouterLink to="/admin" class="k-btn k-btn-import" :style="btnStyle('import')">⬇️ Import</RouterLink>
      <RouterLink to="/parametres" class="k-btn k-btn-params" :style="btnStyle('params')">🎨 Paramètres</RouterLink>
      <span class="hidden px-1 text-sm font-medium sm:inline">{{ session.user.username }}</span>
      <button class="k-btn k-soft" @click="out">Déconnexion</button>
    </div>
  </header>
  <main class="mx-auto max-w-6xl px-4 py-6">
    <RouterView v-if="session.ready" />
  </main>
</template>
