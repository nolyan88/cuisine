<template>
  <div>
    <RouterLink to="/" class="text-sm k-muted hover:underline">← Retour aux recettes</RouterLink>
    <p v-if="error" class="mt-4 text-red-600">{{ error }}</p>
    <article v-if="r" class="mt-4 space-y-6">
      <h1 class="text-3xl font-bold">{{ r.title }}</h1>
      <img v-if="r.image && !videoKind" :src="r.image" :alt="r.title" class="max-h-96 w-full rounded-2xl object-cover" />

      <!-- Vidéo (fichier local, ou TikTok / Instagram / YouTube intégré) -->
      <section v-if="videoKind" class="k-section k-section-video flex flex-col items-center gap-3">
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
          <a :href="r.video_url" target="_blank" rel="noopener" class="k-btn k-btn-main">▶ Voir sur TikTok</a>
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
        <a v-if="r.video_url" :href="r.video_url" target="_blank" rel="noopener" class="text-sm underline">
          Voir l'original{{ r.source_name ? ' (' + r.source_name + ')' : '' }}
        </a>
      </section>

      <p class="whitespace-pre-line k-muted">{{ r.description }}</p>

      <div v-if="isAdmin && !editing" class="flex justify-end gap-2">
        <button class="k-btn k-btn-edit" @click="startEdit">✏️ Modifier la recette</button>
        <button class="k-btn k-btn-delete" :disabled="deleting" @click="removeRecipe">
          {{ deleting ? 'Suppression…' : '🗑️ Supprimer' }}
        </button>
      </div>

      <!-- Mode édition : tout s'enregistre automatiquement -->
      <section v-if="editing" class="k-section k-section-edit space-y-5">
        <div>
          <h2 class="k-section-title">Titre</h2>
          <input v-model="draftTitle" class="k-input w-full" placeholder="Titre de la recette" @input="schedule" />
        </div>

        <div>
          <h2 class="k-section-title">Ingrédients</h2>
          <div class="space-y-2">
            <div v-for="(i, n) in draftIng" :key="n" class="flex gap-2">
              <input v-model="i.qty" class="k-input w-20" placeholder="Qté" inputmode="decimal" @input="schedule" />
              <input v-model="i.unit" class="k-input w-28" placeholder="Unité" @input="schedule" />
              <input v-model="i.name" class="k-input w-full" placeholder="Ingrédient (ex : farine)" @input="schedule" />
              <button class="k-btn k-btn-delete k-btn-sm" type="button" title="Supprimer" @click="removeIngRow(n)">✕</button>
            </div>
          </div>
          <button class="k-btn k-btn-add k-btn-sm mt-2" type="button" @click="addIngRow">+ Ajouter un ingrédient</button>
        </div>

        <div>
          <h2 class="k-section-title">Étapes (facultatif)</h2>
          <div class="space-y-2">
            <div v-for="(s, n) in draftSteps" :key="n" class="flex gap-2">
              <span class="k-step-num">{{ n + 1 }}</span>
              <textarea v-model="s.text" rows="2" class="k-input w-full" placeholder="Décris l'étape" @input="schedule"></textarea>
              <button class="k-btn k-btn-delete k-btn-sm" type="button" title="Supprimer" @click="removeStepRow(n)">✕</button>
            </div>
          </div>
          <button class="k-btn k-btn-add k-btn-sm mt-2" type="button" @click="addStepRow">+ Ajouter une étape</button>
        </div>

        <div class="flex items-center gap-3">
          <button class="k-btn k-btn-done" @click="finishEdit">✔ Terminer</button>
          <span class="text-sm k-muted">
            <template v-if="saveState === 'saving'">Enregistrement…</template>
            <template v-else-if="saveState === 'saved'">Enregistré ✓</template>
            <template v-else-if="saveState === 'error'"><span class="text-red-600">⚠️ {{ saveMsg }}</span></template>
            <template v-else>Les modifications s'enregistrent automatiquement</template>
          </span>
        </div>
      </section>

      <div v-else class="grid gap-6 md:grid-cols-3">
        <!-- Cadre ingrédients (couleur 1 du thème) -->
        <section class="r-frame r-orange md:col-span-1">
          <div class="mb-1 flex items-center justify-between gap-2">
            <h2 class="r-title">Ingrédients ({{ r.servings }} pers.)</h2>
            <button v-if="r.ingredients.length" type="button" class="k-btn k-btn-reset k-btn-sm" @click="resetChecks">
              ↺ Réinitialiser
            </button>
          </div>
          <p v-if="r.ingredients.length" class="mb-3 text-xs k-muted">Touche un ingrédient que tu as déjà à la maison.</p>
          <p v-else class="mb-3 text-sm k-muted">
            Aucun ingrédient pour l'instant.<span v-if="isAdmin"> Utilise « Modifier la recette » pour les saisir.</span>
          </p>
          <ul class="space-y-2 text-sm">
            <li v-for="i in r.ingredients" :key="i.id">
              <button
                type="button"
                class="r-line"
                :class="have[i.id] ? 'r-line-done' : ''"
                :aria-pressed="!!have[i.id]"
                @click="toggle(i); remember(i)"
              >
                <span class="r-check">{{ have[i.id] ? '✓' : '' }}</span>
                <span class="r-text">{{ i.qty ?? '' }} {{ i.unit }} {{ i.name }}</span>
              </button>
            </li>
          </ul>
          <button v-if="r.ingredients.length" class="k-btn k-btn-main k-btn-full mt-4" @click="addMissing">
            🛒 Ajouter le reste aux courses
          </button>
          <p v-if="msg" class="mt-2 text-sm">{{ msg }}
            <RouterLink to="/courses" class="underline">Voir la liste</RouterLink>
          </p>
        </section>

        <!-- Cadre préparation (couleur 2 du thème) -->
        <section class="r-frame r-blue md:col-span-2">
          <div class="mb-1 flex items-center justify-between gap-2">
            <h2 class="r-title">Préparation</h2>
            <button v-if="r.steps.length" type="button" class="k-btn k-btn-reset k-btn-sm" @click="resetSteps">
              ↺ Réinitialiser
            </button>
          </div>
          <p v-if="!r.steps.length" class="text-sm k-muted">Pas d'étapes : regarde la vidéo ci-dessus.</p>
          <p v-else class="mb-3 text-xs k-muted">Touche une étape pour la marquer comme terminée
            ({{ doneCount }}/{{ r.steps.length }}).</p>
          <ol class="space-y-3 text-sm">
            <li v-for="(s, n) in r.steps" :key="s.id">
              <button
                type="button"
                class="r-step"
                :class="stepDone[s.id] ? 'r-step-done' : ''"
                :aria-pressed="!!stepDone[s.id]"
                @click="toggleStep(s)"
              >
                <span class="r-step-num">{{ stepDone[s.id] ? '✓' : n + 1 }}</span>
                <span class="r-text">{{ s.text }}<em v-if="s.timer_seconds" class="ml-1 k-muted">({{ Math.round(s.timer_seconds / 60) }} min)</em></span>
              </button>
            </li>
          </ol>
        </section>
      </div>
    </article>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'

const route = useRoute()
const router = useRouter()

const r = ref(null)
const error = ref('')
const msg = ref('')
const have = ref({})
const stepDone = ref({})
const isAdmin = ref(false)
const deleting = ref(false)
const tiktokFailed = ref(false)

// Édition
const editing = ref(false)
const draftTitle = ref('')
const draftIng = ref([])
const draftSteps = ref([])
const saveState = ref('')
const saveMsg = ref('')
let saveTimer = null

const id = computed(() => route.params.id)
const haveKey = computed(() => `cuisine-have-${id.value}`)
const stepsKey = computed(() => `cuisine-steps-${id.value}`)

async function api(url, opts = {}) {
  const res = await fetch(url, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  })
  if (!res.ok) throw new Error((await res.text()) || res.statusText)
  const ct = res.headers.get('content-type') || ''
  return ct.includes('json') ? res.json() : res.text()
}

/* ---------- Vidéo ---------- */
const localVideo = computed(() =>
  r.value && r.value.video_file ? `/videos/${r.value.video_file}` : ''
)
const tiktokId = computed(() => {
  const m = (r.value?.video_url || '').match(/video\/(\d+)/)
  return m ? m[1] : ''
})
const youtubeId = computed(() => {
  const u = r.value?.video_url || ''
  const m = u.match(/(?:youtu\.be\/|v=|shorts\/)([\w-]{11})/)
  return m ? m[1] : ''
})
const instagramEmbed = computed(() => {
  const u = r.value?.video_url || ''
  const m = u.match(/instagram\.com\/(?:reel|p)\/([\w-]+)/)
  return m ? `https://www.instagram.com/p/${m[1]}/embed` : ''
})
const videoKind = computed(() => {
  if (!r.value) return ''
  if (localVideo.value) return 'local'
  const u = r.value.video_url || ''
  if (/tiktok\.com/.test(u)) return 'tiktok'
  if (/youtu/.test(u)) return 'youtube'
  if (/instagram\.com/.test(u)) return 'instagram'
  return ''
})

function loadTiktokScript() {
  if (videoKind.value !== 'tiktok') return
  if (document.getElementById('tiktok-embed-js')) {
    window.tiktokEmbed?.lib?.render?.()
    return
  }
  const s = document.createElement('script')
  s.id = 'tiktok-embed-js'
  s.src = 'https://www.tiktok.com/embed.js'
  s.async = true
  s.onerror = () => (tiktokFailed.value = true)
  document.body.appendChild(s)
}

/* ---------- Chargement ---------- */
async function load() {
  error.value = ''
  try {
    r.value = await api(`/api/recipes/${id.value}`)
    r.value.ingredients ||= []
    r.value.steps ||= []
    have.value = JSON.parse(localStorage.getItem(haveKey.value) || '{}')
    stepDone.value = JSON.parse(localStorage.getItem(stepsKey.value) || '{}')
    await nextTick()
    loadTiktokScript()
  } catch (e) {
    error.value = 'Impossible de charger la recette.'
  }
}

// La route serveur est /api/auth/me : elle renvoie directement l'utilisateur
async function loadMe() {
  try {
    const me = await api('/api/auth/me')
    const u = me?.user || me || {}
    isAdmin.value = u.role === 'admin' || u.isAdmin === true || u.is_admin === true
  } catch {
    isAdmin.value = false
  }
}

/* ---------- Ingrédients (cases) ---------- */
function toggle(i) {
  have.value = { ...have.value, [i.id]: !have.value[i.id] }
}
function remember() {
  localStorage.setItem(haveKey.value, JSON.stringify(have.value))
}
function resetChecks() {
  have.value = {}
  remember()
}

async function addMissing() {
  const missing = r.value.ingredients.filter((i) => !have.value[i.id])
  try {
    await api('/api/shopping', {
      method: 'POST',
      body: JSON.stringify({
        recipe_id: r.value.id,
        items: missing.map((i) => ({ qty: i.qty, unit: i.unit, name: i.name })),
      }),
    })
    msg.value = `${missing.length} ingrédient(s) ajouté(s).`
  } catch {
    msg.value = "Erreur lors de l'ajout."
  }
}

/* ---------- Étapes terminées ---------- */
const doneCount = computed(() => (r.value ? r.value.steps.filter((s) => stepDone.value[s.id]).length : 0))
function toggleStep(s) {
  stepDone.value = { ...stepDone.value, [s.id]: !stepDone.value[s.id] }
  localStorage.setItem(stepsKey.value, JSON.stringify(stepDone.value))
}
function resetSteps() {
  stepDone.value = {}
  localStorage.setItem(stepsKey.value, JSON.stringify({}))
}

/* ---------- Édition ---------- */
function startEdit() {
  draftTitle.value = r.value.title
  draftIng.value = r.value.ingredients.map((i) => ({ qty: i.qty ?? '', unit: i.unit || '', name: i.name || '' }))
  draftSteps.value = r.value.steps.map((s) => ({ text: s.text, timer_seconds: s.timer_seconds || null }))
  saveState.value = ''
  editing.value = true
}
function addIngRow() {
  draftIng.value.push({ qty: '', unit: '', name: '' })
}
function removeIngRow(n) {
  draftIng.value.splice(n, 1)
  schedule()
}
function addStepRow() {
  draftSteps.value.push({ text: '', timer_seconds: null })
}
function removeStepRow(n) {
  draftSteps.value.splice(n, 1)
  schedule()
}
function schedule() {
  saveState.value = 'saving'
  clearTimeout(saveTimer)
  saveTimer = setTimeout(save, 800)
}
async function save() {
  try {
    await api(`/api/recipes/${id.value}`, {
      method: 'PUT',
      body: JSON.stringify({
        title: draftTitle.value,
        ingredients: draftIng.value.filter((i) => String(i.name).trim()),
        steps: draftSteps.value.filter((s) => String(s.text).trim()),
      }),
    })
    saveState.value = 'saved'
  } catch (e) {
    saveState.value = 'error'
    saveMsg.value = "Échec de l'enregistrement"
  }
}
async function finishEdit() {
  clearTimeout(saveTimer)
  await save()
  editing.value = false
  await load()
}

async function removeRecipe() {
  if (!confirm('Supprimer définitivement cette recette ?')) return
  deleting.value = true
  try {
    await api(`/api/recipes/${id.value}`, { method: 'DELETE' })
    router.push('/')
    window.dispatchEvent(new Event('recipes-changed'))
  } catch {
    deleting.value = false
    error.value = 'Suppression impossible.'
  }
}

onMounted(() => {
  load()
  loadMe()
})
onBeforeUnmount(() => clearTimeout(saveTimer))
watch(id, load)
</script>

<style scoped>
/* Couleurs des cadres : viennent du thème (Paramètres > Thèmes / Boutons) */
.r-orange { --c: var(--frame1); --bg: var(--frame1-bg); --bd: var(--frame1-bd); }
.r-blue   { --c: var(--frame2); --bg: var(--frame2-bg); --bd: var(--frame2-bd); }

/* Cadres */
.r-frame {
  border: 2px solid var(--bd);
  border-top: 6px solid var(--c);
  border-radius: var(--radius);
  padding: 1.25rem;
  background: var(--bg);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.06);
}
.r-title {
  margin: 0;
  padding: 0;
  border: 0;
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--c);
}

/* Ligne d'ingrédient / d'étape = bouton */
.r-line,
.r-step {
  display: flex;
  width: 100%;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 0.6rem 0.75rem;
  text-align: left;
  color: var(--text);
  border: 1px solid var(--bd);
  border-radius: calc(var(--radius) * 0.75);
  background: var(--surface);
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, transform 0.05s;
}
.r-line:hover,
.r-step:hover {
  border-color: var(--c);
}
.r-line:active,
.r-step:active {
  transform: scale(0.99);
}
.r-text {
  flex: 1;
}

/* Pastille case à cocher */
.r-check {
  display: inline-flex;
  height: 1.4rem;
  width: 1.4rem;
  flex: none;
  align-items: center;
  justify-content: center;
  border: 2px solid var(--c);
  border-radius: 0.4rem;
  font-weight: 700;
  color: #fff;
  background: var(--surface);
}
.r-line-done {
  background: var(--bg);
  border-color: var(--c);
}
.r-line-done .r-check {
  background: var(--c);
  border-color: var(--c);
}
.r-line-done .r-text {
  text-decoration: line-through;
  opacity: 0.6;
}

/* Numéro d'étape */
.r-step-num {
  display: inline-flex;
  height: 1.7rem;
  width: 1.7rem;
  flex: none;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  background: var(--surface);
  font-weight: 700;
  border: 2px solid var(--c);
  color: var(--c);
}
.r-step-done {
  background: var(--bg);
  border-color: var(--c);
}
.r-step-done .r-step-num {
  background: var(--c);
  border-color: var(--c);
  color: #fff;
}
.r-step-done .r-text {
  text-decoration: line-through;
  opacity: 0.6;
}
</style>
