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
      <nav class="flex gap-1 text-sm">
        <RouterLink to="/" class="rounded-full px-3 py-1 text-stone-600 hover:bg-stone-100" active-class="bg-stone-100 font-medium">Recettes</RouterLink>
      </nav>
      <div class="flex-1"></div>
      <span class="text-sm text-stone-500">{{ session.user.username }}</span>
      <button class="btn-ghost" @click="out">Déconnexion</button>
    </div>
  </header>
  <main class="mx-auto max-w-6xl px-4 py-6">
    <RouterView v-if="session.ready" />
  </main>
</template>
