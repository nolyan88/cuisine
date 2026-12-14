<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import * as S from '../session.js';
import { loadTheme } from '../theme.js';

loadTheme();

const router = useRouter();
const username = ref('');
const password = ref('');
const error = ref('');
const loading = ref(false);
const showPwd = ref(false);
const imgOk = ref(true);

// Image de fond (cuisine moderne). Si elle ne charge pas, le dégradé seul reste affiché.
const BG = 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?auto=format&fit=crop&w=1920&q=80';

onMounted(() => {
  const img = new Image();
  img.onerror = () => (imgOk.value = false);
  img.src = BG;
  if (S.session?.user) router.replace('/');
});

async function submit() {
  error.value = '';
  if (!username.value || !password.value) {
    error.value = 'Renseigne ton identifiant et ton mot de passe.';
    return;
  }
  loading.value = true;
  try {
    const fn = S.doLogin || S.login;
    if (!fn) throw new Error('Fonction de connexion introuvable dans session.js');
    const res = await fn(username.value, password.value);
    if (res === false || res?.error) throw new Error(res?.error || 'Identifiants incorrects');
    if (S.loadSession) await S.loadSession();
    if (S.session && !S.session.user) throw new Error('Identifiants incorrects');
    router.replace('/');
  } catch (e) {
    error.value = e?.message || 'Identifiants incorrects';
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="login-wrap">
    <div class="login-bg" :style="imgOk ? { backgroundImage: `url(${BG})` } : {}"></div>
    <div class="login-overlay"></div>
    <div class="blob b1"></div>
    <div class="blob b2"></div>
    <div class="blob b3"></div>

    <div class="login-card">
      <div class="logo">🍳</div>
      <h1 class="title">Cuisine</h1>
      <p class="subtitle">Tes recettes, tes courses, tes envies.</p>

      <form @submit.prevent="submit" class="form">
        <label class="field">
          <span>👤</span>
          <input v-model="username" type="text" placeholder="Identifiant" autocomplete="username" />
        </label>

        <label class="field">
          <span>🔒</span>
          <input
            v-model="password"
            :type="showPwd ? 'text' : 'password'"
            placeholder="Mot de passe"
            autocomplete="current-password"
          />
          <button type="button" class="eye" @click="showPwd = !showPwd">
            {{ showPwd ? '🙈' : '👁️' }}
          </button>
        </label>

        <p v-if="error" class="error">{{ error }}</p>

        <button type="submit" class="submit" :disabled="loading">
          <span v-if="!loading">Se connecter</span>
          <span v-else class="spinner"></span>
        </button>
      </form>

      <div class="chips">
        <span>🥗 Recettes</span>
        <span>🛒 Courses</span>
        <span>⬇️ Import</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.login-wrap {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  overflow: hidden;
  font-family: inherit;
}
.login-bg {
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, #f97316, #ec4899, #8b5cf6);
  background-size: cover;
  background-position: center;
  transform: scale(1.05);
  animation: zoom 25s ease-in-out infinite alternate;
}
.login-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, rgba(249,115,22,.75), rgba(236,72,153,.6) 50%, rgba(99,102,241,.75));
  background-size: 200% 200%;
  animation: shift 12s ease infinite;
}
.blob {
  position: absolute;
  border-radius: 50%;
  filter: blur(60px);
  opacity: .55;
  animation: float 14s ease-in-out infinite;
}
.b1 { width: 340px; height: 340px; background: #fbbf24; top: -80px; left: -60px; }
.b2 { width: 400px; height: 400px; background: #a855f7; bottom: -120px; right: -80px; animation-delay: -5s; }
.b3 { width: 260px; height: 260px; background: #f43f5e; top: 40%; left: 60%; animation-delay: -9s; }

.login-card {
  position: relative;
  width: 100%;
  max-width: 400px;
  padding: 2.5rem 2rem 2rem;
  border-radius: 28px;
  background: rgba(255, 255, 255, 0.18);
  border: 1px solid rgba(255, 255, 255, 0.35);
  backdrop-filter: blur(20px) saturate(160%);
  -webkit-backdrop-filter: blur(20px) saturate(160%);
  box-shadow: 0 25px 60px rgba(0, 0, 0, 0.3);
  text-align: center;
  color: #fff;
  animation: pop .6s cubic-bezier(.2,.9,.3,1.2);
}
.logo {
  width: 76px; height: 76px;
  margin: 0 auto 1rem;
  display: grid; place-items: center;
  font-size: 2.4rem;
  border-radius: 24px;
  background: linear-gradient(135deg, #fb923c, #ec4899);
  box-shadow: 0 10px 25px rgba(236, 72, 153, .5);
}
.title { font-size: 2.2rem; font-weight: 800; margin: 0; letter-spacing: -.02em; text-shadow: 0 2px 10px rgba(0,0,0,.2); }
.subtitle { margin: .3rem 0 1.8rem; opacity: .9; font-size: .95rem; }

.form { display: flex; flex-direction: column; gap: .9rem; }
.field {
  display: flex; align-items: center; gap: .6rem;
  padding: .2rem .9rem;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.9);
  box-shadow: 0 4px 14px rgba(0,0,0,.1);
  transition: box-shadow .2s, transform .2s;
}
.field:focus-within { box-shadow: 0 0 0 3px rgba(255,255,255,.6), 0 6px 20px rgba(0,0,0,.15); transform: translateY(-1px); }
.field input {
  flex: 1; border: 0; outline: none; background: transparent;
  padding: .8rem 0; font-size: 1rem; color: #292524;
}
.eye { border: 0; background: transparent; cursor: pointer; font-size: 1.1rem; }

.error {
  margin: 0; padding: .6rem .8rem; border-radius: 12px;
  background: rgba(239, 68, 68, .85); font-size: .88rem; font-weight: 600;
}
.submit {
  margin-top: .4rem; padding: .95rem;
  border: 0; border-radius: 16px; cursor: pointer;
  font-size: 1.05rem; font-weight: 700; color: #fff;
  background: linear-gradient(135deg, var(--acc, #f97316), var(--acc2, #ec4899));
  box-shadow: 0 10px 25px rgba(0,0,0,.25);
  transition: transform .15s, box-shadow .15s, filter .15s;
  min-height: 52px;
}
.submit:hover { transform: translateY(-2px); filter: brightness(1.08); box-shadow: 0 14px 30px rgba(0,0,0,.3); }
.submit:disabled { opacity: .7; cursor: wait; transform: none; }
.spinner {
  display: inline-block; width: 22px; height: 22px;
  border: 3px solid rgba(255,255,255,.4); border-top-color: #fff;
  border-radius: 50%; animation: spin .8s linear infinite;
}
.chips { display: flex; justify-content: center; gap: .5rem; margin-top: 1.6rem; flex-wrap: wrap; }
.chips span {
  padding: .35rem .8rem; border-radius: 999px; font-size: .8rem; font-weight: 600;
  background: rgba(255,255,255,.22); border: 1px solid rgba(255,255,255,.3);
}

@keyframes zoom { from { transform: scale(1.05); } to { transform: scale(1.15); } }
@keyframes shift { 0%,100% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } }
@keyframes float { 0%,100% { transform: translate(0,0); } 50% { transform: translate(40px,-30px); } }
@keyframes pop { from { opacity: 0; transform: translateY(20px) scale(.96); } to { opacity: 1; transform: none; } }
@keyframes spin { to { transform: rotate(360deg); } }
</style>
