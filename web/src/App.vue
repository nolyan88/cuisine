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
  <header v-if="session.user" class="sticky top-0 z-20 border-b border-stone-200/70 bg-white/80 backdrop-blur">
    <div class="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
      <RouterLink to="/" class="text-lg font-bold text-brand-600">🍳 Cuisine</RouterLink>
      <div class="flex-1"></div>
      <RouterLink to="/courses" class="btn-ghost">🛒 Courses</RouterLink>
      <RouterLink to="/admin" class="btn-ghost">Import</RouterLink>
      <span class="text-sm text-stone-500">{{ session.user.username }}</span>
      <button class="btn-ghost" @click="out">Déconnexion</button>
    </div>
  </header>
  <main class="mx-auto max-w-6xl px-4 py-6">
    <RouterView v-if="session.ready" />
  </main>
</template>
