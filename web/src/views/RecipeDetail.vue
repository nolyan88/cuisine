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
            <div v-for="(s, n) in draftSteps" :key="n" class="flex items-start gap-2">
              <span class="k-step-num">{{ n + 1 }}</span>
              <textarea v-model="s.text" rows="2" class="k-input w-full" placeholder="Décris l'étape" @input="schedule"></textarea>
              <input
                v-model="s.minutes"
                class="k-input w-24"
                placeholder="Min"
                title="Durée du chronomètre en minutes (facultatif)"
                inputmode="decimal"
                @input="schedule"
              />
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
              <div
                class="r-step"
                :class="[stepDone[s.id] ? 'r-step-done' : '', timers[s.id]?.finished ? 'r-step-ring' : '']"
              >
                <button
                  type="button"
                  class="r-step-main"
                  :aria-pressed="!!stepDone[s.id]"
                  @click="toggleStep(s)"
                >
                  <span class="r-step-num">{{ stepDone[s.id] ? '✓' : n + 1 }}</span>
                  <span class="r-text">{{ s.text }}<em v-if="s.timer_seconds" class="ml-1 k-muted">({{ fmtDuration(s.timer_seconds) }})</em></span>
                </button>

                <!-- Chronomètre de l'étape -->
                <div v-if="s.timer_seconds > 0" class="r-timer">
                  <button
                    v-if="!timers[s.id]"
                    type="button"
                    class="k-btn k-btn-main k-btn-sm"
                    @click="startTimer(s)"
                  >
                    ⏱ Lancer {{ fmtDuration(s.timer_seconds) }}
                  </button>
                  <template v-else>
                    <span class="r-clock" :class="{ 'r-clock-end': timers[s.id].finished }">
                      {{ timers[s.id].finished ? '⏰ Terminé !' : fmtClock(timers[s.id].remaining) }}
                    </span>
                    <button
                      v-if="!timers[s.id].finished"
                      type="button"
                      class="k-btn k-btn-reset k-btn-sm"
                      @click="togglePause(s)"
                    >
                      {{ timers[s.id].running ? '⏸ Pause' : '▶ Reprendre' }}
                    </button>
                    <button type="button" class="k-btn k-btn-reset k-btn-sm" @click="stopTimer(s)">
                      {{ timers[s.id].finished ? 'OK' : '⏹ Arrêter' }}
                    </button>
                  </template>
                </div>
              </div>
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

async function loadMe() {
  try {
    const me = await api('/api/auth/me')
    const u = me?.user || me || {}
    isAdmin.value =
      u.role === 'admin' ||
      u.isAdmin === true ||
      u.is_admin === true ||
      me?.role === 'admin' ||
      me?.isAdmin === true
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
  if (!missing.length) {
    msg.value = 'Tout est déjà coché, rien à ajouter.'
    return
  }
  try {
    await api('/api/shopping', {
      method: 'POST',
      body: JSON.stringify({
        recipe_id: r.value.id,
        items: missing.map((i) => ({ qty: i.qty, unit: i.unit, name: i.name })),
      }),
    })
    msg.value = `${missing.length} ingrédient(s) ajouté(s).`
  } catch (e) {
    msg.value = "Erreur lors de l'ajout : " + (e && e.message ? e.message.slice(0, 200) : 'inconnue')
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

/* ---------- Chronomètres ---------- */
// timers[stepId] = { remaining (s), running, finished, endAt (ms) }
const timers = ref({})
let tick = null
let audioCtx = null

function fmtClock(sec) {
  const s = Math.max(0, Math.round(sec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = s % 60
  const p = (n) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${p(m)}:${p(ss)}` : `${p(m)}:${p(ss)}`
}
function fmtDuration(sec) {
  const m = Math.round(sec / 60)
  if (m >= 60) {
    const h = Math.floor(m / 60)
    const rest = m % 60
    return rest ? `${h} h ${rest} min` : `${h} h`
  }
  return m >= 1 ? `${m} min` : `${sec} s`
}

function beep() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)()
    const play = (delay) => {
      const o = audioCtx.createOscillator()
      const g = audioCtx.createGain()
      o.type = 'sine'
      o.frequency.value = 880
      g.gain.value = 0.25
      o.connect(g)
      g.connect(audioCtx.destination)
      o.start(audioCtx.currentTime + delay)
      o.stop(audioCtx.currentTime + delay + 0.3)
    }
    for (let i = 0; i < 4; i++) play(i * 0.5)
  } catch {
    /* pas de son disponible */
  }
  if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 300])
}

function runTick() {
  const now = Date.now()
  let anyRunning = false
  const next = { ...timers.value }
  for (const key of Object.keys(next)) {
    const t = next[key]
    if (!t.running) continue
    const remaining = Math.max(0, Math.round((t.endAt - now) / 1000))
    if (remaining <= 0) {
      next[key] = { ...t, remaining: 0, running: false, finished: true }
      beep()
    } else {
      next[key] = { ...t, remaining }
      anyRunning = true
    }
  }
  timers.value = next
  if (!anyRunning && tick) {
    clearInterval(tick)
    tick = null
  }
}
function ensureTick() {
  if (!tick) tick = setInterval(runTick, 250)
}

function startTimer(s) {
  // Déverrouille l'audio (nécessite un geste de l'utilisateur)
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)()
    audioCtx.resume?.()
  } catch {
    /* ignore */
  }
  timers.value = {
    ...timers.value,
    [s.id]: {
      remaining: s.timer_seconds,
      running: true,
      finished: false,
      endAt: Date.now() + s.timer_seconds * 1000,
    },
  }
  ensureTick()
}
function togglePause(s) {
  const t = timers.value[s.id]
  if (!t || t.finished) return
  if (t.running) {
    timers.value = {
      ...timers.value,
      [s.id]: { ...t, running: false, remaining: Math.max(0, Math.round((t.endAt - Date.now()) / 1000)) },
    }
  } else {
    timers.value = {
      ...timers.value,
      [s.id]: { ...t, running: true, endAt: Date.now() + t.remaining * 1000 },
    }
    ensureTick()
  }
}
function stopTimer(s) {
  const next = { ...timers.value }
  delete next[s.id]
  timers.value = next
}

/* ---------- Édition ---------- */
function startEdit() {
  draftTitle.value = r.value.title
  draftIng.value = r.value.ingredients.map((i) => ({ qty: i.qty ?? '', unit: i.unit || '', name: i.name || '' }))
  draftSteps.value = r.value.steps.map((s) => ({
    text: s.text,
    minutes: s.timer_seconds ? String(Math.round((s.timer_seconds / 60) * 100) / 100) : '',
  }))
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
  draftSteps.value.push({ text: '', minutes: '' })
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
        steps: draftSteps.value
          .filter((s) => String(s.text).trim())
          .map((s) => {
            const min = parseFloat(String(s.minutes).replace(',', '.'))
            return {
              text: s.text,
              timer_seconds: min > 0 ? Math.round(min * 60) : null,
            }
          }),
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
onBeforeUnmount(() => {
  clearTimeout(saveTimer)
  if (tick) clearInterval(tick)
})
watch(id, () => {
  timers.value = {}
  load()
})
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

/* Ligne d'ingrédient / d'étape */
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
  transition: background 0.15s, border-color 0.15s, transform 0.05s;
}
.r-line {
  cursor: pointer;
}
.r-line:hover,
.r-step:hover {
  border-color: var(--c);
}
.r-line:active {
  transform: scale(0.99);
}
.r-text {
  flex: 1;
}

/* Étape : zone cliquable + chronomètre */
.r-step {
  flex-direction: column;
  gap: 0.5rem;
}
.r-step-main {
  display: flex;
  width: 100%;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 0;
  text-align: left;
  color: inherit;
  background: transparent;
  border: 0;
  cursor: pointer;
}
.r-timer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  padding-left: 2.45rem;
}
.r-clock {
  font-variant-numeric: tabular-nums;
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--c);
}
.r-clock-end {
  color: #dc2626;
}
.r-step-ring {
  border-color: #dc2626;
  animation: r-ring 0.8s ease-in-out infinite;
}
@keyframes r-ring {
  0%, 100% { background: var(--surface); }
  50% { background: #fee2e2; }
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
