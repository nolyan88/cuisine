<script setup>
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../api.js';

const props = defineProps({ id: String });
const router = useRouter();
const r = ref(null);
const error = ref('');
const have = ref({});
const msg = ref('');
const me = ref(null);
const deleting = ref(false);
const tiktokFailed = ref(false);

// Édition (admin) : enregistrement automatique
const editing = ref(false);
const draftTitle = ref('');
const draftIng = ref([]);
const draftSteps = ref([]);
const saveState = ref(''); // '', 'saving', 'saved', 'error'
const saveMsg = ref('');
let timer = null;
let pending = false;

const norm = (s) => String(s || '').trim().toLowerCase();

const isAdmin = computed(() => me.value && (me.value.is_admin || me.value.role === 'admin'));

// Vidéo téléchargée sur le serveur (prioritaire sur les lecteurs externes)
const localVideo = computed(() => (r.value?.video_file ? `/videos/${r.value.video_file}` : ''));

const videoKind = computed(() => {
  if (localVideo.value) return 'local';
  const u = r.value?.video_url || '';
  if (/tiktok\.com/.test(u)) return 'tiktok';
  if (/instagram\.com/.test(u)) return 'instagram';
  if (/youtube\.com|youtu\.be/.test(u)) return 'youtube';
  return '';
});

const tiktokId = computed(() => {
  const m = (r.value?.video_url || '').match(/\/video\/(\d+)/);
  return m ? m[1] : '';
});

const youtubeId = computed(() => {
  const u = r.value?.video_url || '';
  const m =
    u.match(/youtu\.be\/([\w-]{6,})/) ||
    u.match(/[?&]v=([\w-]{6,})/) ||
    u.match(/youtube\.com\/(?:shorts|embed)\/([\w-]{6,})/);
  return m ? m[1] : '';
});

const instagramEmbed = computed(() => {
  const m = (r.value?.video_url || '').match(/instagram\.com\/(p|reel|tv)\/([\w-]+)/);
  return m ? `https://www.instagram.com/${m[1]}/${m[2]}/embed` : '';
});

async function load() {
  r.value = await api.get(`/api/recipes/${props.id}`);
  const pantry = await api.get('/api/pantry');
  const set = new Set(pantry);
  have.value = {};
  for (const i of r.value.ingredients) have.value[i.id] = set.has(norm(i.name));
}

onMounted(async () => {
  try {
    try {
      me.value = await api.get('/api/auth/me');
    } catch {}
    await load();
    await nextTick();
    // Le lecteur TikTok est chargé via le script officiel
    if (videoKind.value === 'tiktok' && tiktokId.value && !document.getElementById('tiktok-embed-js')) {
      const s = document.createElement('script');
      s.id = 'tiktok-embed-js';
      s.async = true;
      s.src = 'https://www.tiktok.com/embed.js';
      s.onerror = () => {
        tiktokFailed.value = true;
      };
      document.body.appendChild(s);
    }
  } catch (e) {
    error.value = e.message;
  }
});

onBeforeUnmount(() => {
  if (timer) {
    clearTimeout(timer);
    if (pending) flush();
  }
});

async function toggle(i) {
  have.value[i.id] = !have.value[i.id];
}

async function remember(i) {
  if (have.value[i.id]) await api.post('/api/pantry', { name: i.name });
  else await api.post('/api/pantry/remove', { name: i.name });
}

// Décoche toutes les cases de cette recette et les retire du garde-manger
async function resetChecks() {
  for (const i of r.value.ingredients) {
    if (have.value[i.id]) await api.post('/api/pantry/remove', { name: i.name });
    have.value[i.id] = false;
  }
  msg.value = '';
}

async function addMissing() {
  const items = r.value.ingredients
    .filter((i) => !have.value[i.id])
    .map((i) => ({ name: i.name, qty: i.qty, unit: i.unit, aisle: i.aisle }));
  if (!items.length) {
    msg.value = 'Tu as déjà tout 🎉';
    return;
  }
  await api.post('/api/shopping/add', { items });
  msg.value = `✅ ${items.length} ingrédient(s) ajouté(s) à la liste de courses`;
}

// ---- Suppression de la recette (admin) ----
async function removeRecipe() {
  if (!confirm(`Supprimer la recette « ${r.value.title} » ? Cette action est définitive.`)) return;
  deleting.value = true;
  try {
    await api.del(`/api/recipes/${props.id}`);
    await router.push('/');
    window.dispatchEvent(new Event('recipes-changed'));
  } catch (e) {
    error.value = e.message || 'Suppression impossible';
  } finally {
    deleting.value = false;
  }
}

// ---- Édition avec enregistrement automatique ----
function startEdit() {
  draftTitle.value = r.value.title || '';
  draftIng.value = r.value.ingredients.map((i) => ({ qty: i.qty ?? '', unit: i.unit || '', name: i.name || '' }));
  if (!draftIng.value.length) draftIng.value.push({ qty: '', unit: '', name: '' });
  draftSteps.value = r.value.steps.map((s) => ({ text: s.text || '', timer_seconds: s.timer_seconds || null }));
  saveState.value = '';
  saveMsg.value = '';
  editing.value = true;
}

function parseQty(q) {
  if (q === '' || q == null) return null;
  const n = Number(String(q).replace(',', '.'));
  return isNaN(n) ? null : n;
}

async function flush() {
  pending = false;
  saveState.value = 'saving';
  saveMsg.value = '';
  try {
    const title = String(draftTitle.value).trim();
    const ingredients = draftIng.value
      .filter((i) => String(i.name).trim())
      .map((i) => ({ qty: parseQty(i.qty), unit: String(i.unit || '').trim(), name: String(i.name).trim() }));
    const steps = draftSteps.value
      .filter((s) => String(s.text).trim())
      .map((s) => ({ text: String(s.text).trim(), timer_seconds: s.timer_seconds ? Number(s.timer_seconds) : null }));

    // Le titre passe par la route complète (qui conserve les autres champs)
    if (title && title !== r.value.title) {
      const b = r.value;
      await api.put(`/api/recipes/${props.id}`, {
        title,
        description: b.description,
        image: b.image,
        category: b.category,
        diet: b.diet,
        difficulty: b.difficulty,
        prep_minutes: b.prep_minutes,
        cook_minutes: b.cook_minutes,
        servings: b.servings,
        tags: b.tags,
        ingredients,
        steps,
      });
      r.value.title = title;
    } else {
      await api.put(`/api/recipes/${props.id}/content`, { ingredients, steps });
    }
    saveState.value = 'saved';
  } catch (e) {
    saveState.value = 'error';
    saveMsg.value = e.message || 'Erreur';
  }
}

// À appeler après chaque modification : enregistre ~1 s après la dernière frappe
function schedule() {
  pending = true;
  saveState.value = 'saving';
  if (timer) clearTimeout(timer);
  timer = setTimeout(flush, 1000);
}

function addIngRow() {
  draftIng.value.push({ qty: '', unit: '', name: '' });
}
function removeIngRow(n) {
  draftIng.value.splice(n, 1);
  schedule();
}
function addStepRow() {
  draftSteps.value.push({ text: '', timer_seconds: null });
}
function removeStepRow(n) {
  draftSteps.value.splice(n, 1);
  schedule();
}

async function finishEdit() {
  if (timer) clearTimeout(timer);
  if (pending) await flush();
  if (saveState.value === 'error') return;
  editing.value = false;
  try {
    await load();
  } catch (e) {
    error.value = e.message;
  }
}
</script>

<template>
  <div>
    <RouterLink to="/" class="text-sm text-stone-500 hover:underline">← Retour aux recettes</RouterLink>
    <p v-if="error" class="mt-4 text-red-600">{{ error }}</p>
    <article v-if="r" class="mt-4 space-y-6">
      <h1 class="text-3xl font-bold">{{ r.title }}</h1>
      <img v-if="r.image && !videoKind" :src="r.image" :alt="r.title" class="max-h-96 w-full rounded-2xl object-cover" />

      <!-- Vidéo (fichier local, ou TikTok / Instagram / YouTube intégré) -->
      <section v-if="videoKind" class="card flex flex-col items-center gap-3 p-4">
        <video
          v-if="videoKind === 'local'"
          :src="localVideo"
          :poster="r.image || undefined"
          controls
          playsinline
          preload="metadata"
          class="max-h-[75vh] w-full max-w-md rounded-xl bg-black"
        ></video>
        <blockquote
          v-else-if="videoKind === 'tiktok' && tiktokId && !tiktokFailed"
          class="tiktok-embed"
          :cite="r.video_url"
          :data-video-id="tiktokId"
          style="max-width: 605px; min-width: 325px"
        >
          <section></section>
        </blockquote>
        <div v-else-if="videoKind === 'tiktok'" class="flex flex-col items-center gap-3">
          <img v-if="r.image" :src="r.image" :alt="r.title" class="max-h-96 rounded-2xl object-cover" />
          <a :href="r.video_url" target="_blank" rel="noopener" class="btn-primary">▶ Voir sur TikTok</a>
        </div>
        <iframe
          v-else-if="videoKind === 'youtube' && youtubeId"
          :src="`https://www.youtube.com/embed/${youtubeId}`"
          class="aspect-video w-full max-w-2xl rounded-xl"
          allowfullscreen
        ></iframe>
        <iframe
          v-else-if="videoKind === 'instagram' && instagramEmbed"
          :src="instagramEmbed"
          class="h-[560px] w-full max-w-md rounded-xl"
          allowfullscreen
        ></iframe>
        <img v-else-if="r.image" :src="r.image" :alt="r.title" class="max-h-96 rounded-2xl object-cover" />
        <a v-if="r.video_url" :href="r.video_url" target="_blank" rel="noopener" class="text-sm text-brand-600 underline">
          Voir l'original{{ r.source_name ? ' (' + r.source_name + ')' : '' }}
        </a>
      </section>

      <p class="whitespace-pre-line text-stone-600">{{ r.description }}</p>

      <div v-if="isAdmin && !editing" class="flex justify-end gap-2">
        <button class="btn-ghost" @click="startEdit">✏️ Modifier la recette</button>
        <button class="btn-ghost text-red-600" :disabled="deleting" @click="removeRecipe">
          {{ deleting ? 'Suppression…' : '🗑️ Supprimer' }}
        </button>
      </div>

      <!-- Mode édition : tout s'enregistre automatiquement -->
      <section v-if="editing" class="card space-y-5 p-5">
        <div>
          <h2 class="mb-2 font-semibold">Titre</h2>
          <input v-model="draftTitle" class="input w-full" placeholder="Titre de la recette" @input="schedule" />
        </div>

        <div>
          <h2 class="mb-2 font-semibold">Ingrédients</h2>
          <div class="space-y-2">
            <div v-for="(i, n) in draftIng" :key="n" class="flex gap-2">
              <input v-model="i.qty" class="input w-20" placeholder="Qté" inputmode="decimal" @input="schedule" />
              <input v-model="i.unit" class="input w-28" placeholder="Unité" @input="schedule" />
              <input v-model="i.name" class="input w-full" placeholder="Ingrédient (ex : farine)" @input="schedule" />
              <button class="btn-ghost" type="button" title="Supprimer" @click="removeIngRow(n)">✕</button>
            </div>
          </div>
          <button class="btn-ghost mt-2" type="button" @click="addIngRow">+ Ajouter un ingrédient</button>
        </div>

        <div>
          <h2 class="mb-2 font-semibold">Étapes (facultatif)</h2>
          <div class="space-y-2">
            <div v-for="(s, n) in draftSteps" :key="n" class="flex gap-2">
              <span class="pt-2 font-bold text-brand-600">{{ n + 1 }}</span>
              <textarea v-model="s.text" rows="2" class="input w-full" placeholder="Décris l'étape" @input="schedule"></textarea>
              <button class="btn-ghost" type="button" title="Supprimer" @click="removeStepRow(n)">✕</button>
            </div>
          </div>
          <button class="btn-ghost mt-2" type="button" @click="addStepRow">+ Ajouter une étape</button>
        </div>

        <div class="flex items-center gap-3">
          <button class="btn-primary" @click="finishEdit">✔ Terminer</button>
          <span class="text-sm text-stone-500">
            <template v-if="saveState === 'saving'">Enregistrement…</template>
            <template v-else-if="saveState === 'saved'">Enregistré ✓</template>
            <template v-else-if="saveState === 'error'"><span class="text-red-600">⚠️ {{ saveMsg }}</span></template>
            <template v-else>Les modifications s'enregistrent automatiquement</template>
          </span>
        </div>
      </section>

      <div v-else class="grid gap-6 md:grid-cols-3">
        <section class="card p-5 md:col-span-1">
          <div class="mb-1 flex items-center justify-between gap-2">
            <h2 class="font-semibold">Ingrédients ({{ r.servings }} pers.)</h2>
            <button
              v-if="r.ingredients.length"
              type="button"
              class="text-xs text-brand-600 underline"
              @click="resetChecks"
            >
              ↺ Réinitialiser les cases
            </button>
          </div>
          <p v-if="r.ingredients.length" class="mb-3 text-xs text-stone-500">Coche ce que tu as déjà à la maison.</p>
          <p v-else class="mb-3 text-sm text-stone-500">
            Aucun ingrédient pour l'instant.<span v-if="isAdmin"> Utilise « Modifier la recette » pour les saisir.</span>
          </p>
          <ul class="space-y-1.5 text-sm">
            <li v-for="i in r.ingredients" :key="i.id">
              <label class="flex cursor-pointer items-start gap-2">
                <input type="checkbox" class="mt-1" :checked="have[i.id]" @change="toggle(i); remember(i)" />
                <span :class="have[i.id] ? 'text-stone-400 line-through' : ''">{{ i.qty ?? '' }} {{ i.unit }} {{ i.name }}</span>
              </label>
            </li>
          </ul>
          <button v-if="r.ingredients.length" class="btn-primary mt-4 w-full" @click="addMissing">🛒 Ajouter le reste aux courses</button>
          <p v-if="msg" class="mt-2 text-sm">{{ msg }}
            <RouterLink to="/courses" class="text-brand-600 underline">Voir la liste</RouterLink>
          </p>
        </section>
        <section class="card p-5 md:col-span-2">
          <h2 class="mb-3 font-semibold">Préparation</h2>
          <p v-if="!r.steps.length" class="text-sm text-stone-500">Pas d'étapes : regarde la vidéo ci-dessus.</p>
          <ol class="space-y-3 text-sm">
            <li v-for="(s, n) in r.steps" :key="s.id" class="flex gap-3">
              <span class="font-bold text-brand-600">{{ n + 1 }}</span>
              <span>{{ s.text }}<em v-if="s.timer_seconds" class="ml-1 text-stone-400">({{ Math.round(s.timer_seconds / 60) }} min)</em></span>
            </li>
          </ol>
        </section>
      </div>
    </article>
  </div>
</template>
