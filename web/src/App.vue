<script setup>
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { session, loadSession, doLogout } from './session.js';

const router = useRouter();
onMounted(async () => {
  await loadSession();
  if (!session.user) router.replace('/login');
});
async function out() {
  await doLogout();
  router.replace('/login');
}
</script>

<template>
  <header v-if="session.user" class="sticky top-0 z-20 border-b border-white/50 bg-white/60 backdrop-blur-md">
    <div class="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
      <RouterLink to="/" class="text-xl font-extrabold grad-text">🍳 Cuisine</RouterLink>
      <div class="flex-1"></div>
      <RouterLink to="/courses" class="btn-ghost">🛒 Courses</RouterLink>
      <RouterLink to="/admin" class="btn-ghost">Import</RouterLink>
      <RouterLink to="/parametres" class="btn-ghost">🎨 Paramètres</RouterLink>
      <span class="hidden text-sm text-stone-500 sm:inline">{{ session.user.username }}</span>
      <button class="btn-ghost" @click="out">Déconnexion</button>
    </div>
  </header>
  <main class="mx-auto max-w-6xl px-4 py-6">
    <RouterView v-if="session.ready" />
  </main>
</template>
