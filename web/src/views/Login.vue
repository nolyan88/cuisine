<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { doLogin } from '../session.js';

const router = useRouter();
const username = ref('');
const password = ref('');
const error = ref('');

async function submit() {
  error.value = '';
  try {
    await doLogin(username.value, password.value);
    router.replace('/');
  } catch (e) {
    error.value = e.message;
  }
}
</script>

<template>
  <div class="mx-auto mt-16 max-w-sm">
    <form class="card space-y-4 p-6" @submit.prevent="submit">
      <h1 class="text-2xl font-bold">Connexion</h1>
      <input v-model="username" class="input" placeholder="Identifiant" autocomplete="username" />
      <input v-model="password" class="input" type="password" placeholder="Mot de passe" autocomplete="current-password" />
      <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
      <button class="btn-primary w-full">Se connecter</button>
    </form>
  </div>
</template>
