<script setup>
import { ref, reactive, onMounted } from 'vue';
import { api } from '../api.js';

const sources = ref([]);
const url = ref('');
const msg = ref('');
const busy = ref(false);
const hours = ref(0);
const form = reactive({ name: '', url: '', kind: 'sitemap', max_per_run: 20 });
const ai = reactive({ configured: false, base_url: '', model: '', key: '' });

async function loadAll() {
  sources.value = await api.get('/api/admin/sources');
  hours.value = (await api.get('/api/admin/settings')).auto_import_hours;
  const a = await api.get('/api/admin/ai');
  ai.configured = a.configured;
  ai.base_url = a.base_url;
  ai.model = a.model;
}
onMounted(loadAll);

async function importOne() {
  if (!url.value) return;
  busy.value = true;
  msg.value = 'Import en cours…';
  try {
    const r = await api.post('/api/admin/import-url', { url: url.value });
    msg.value = r.ok ? `✅ Importée : ${r.title}` : `⚠️ ${r.reason}`;
    if (r.ok) url.value = '';
  } catch (e) {
    msg.value = '⚠️ ' + (e.message || 'Erreur');
  }
  busy.value = false;
}

// Enregistre seulement le lien de la vidéo (sans IA) ; ingrédients saisis ensuite à la main
async function saveLink() {
  if (!url.value) return;
  busy.value = true;
  msg.value = 'Enregistrement du lien…';
  try {
    const r = await api.post('/api/admin/save-link', { url: url.value });
    msg.value = r.ok
      ? `✅ Lien enregistré : ${r.title}. Ouvre la recette pour saisir les ingrédients.`
      : `⚠️ ${r.reason}`;
    if (r.ok) url.value = '';
  } catch (e) {
    msg.value = '⚠️ ' + (e.message || 'Erreur');
  }
  busy.value = false;
}

async function saveAi() {
  try {
    const r = await api.put('/api/admin/ai', { key: ai.key, model: ai.model, base_url: ai.base_url });
    ai.configured = r.configured;
    ai.base_url = r.base_url;
    ai.model = r.model;
    ai.key = '';
    msg.value = r.configured ? '✅ Réglages IA enregistrés' : '⚠️ Aucune clé enregistrée';
  } catch (e) {
    msg.value = '⚠️ ' + (e.message || 'Erreur');
  }
}

async function addSource() {
  if (!form.name || !form.url) return;
  await api.post('/api/admin/sources', { ...form });
  Object.assign(form, { name: '', url: '', kind: 'sitemap', max_per_run: 20 });
  await loadAll();
}

async function runSource(s) {
  busy.value = true;
  msg.value = `Import depuis ${s.name}… (peut prendre plusieurs minutes)`;
  try {
    const r = await api.post(`/api/admin/sources/${s.id}/run`);
    msg.value = `✅ ${r.imported} importée(s), ${r.skipped} ignorée(s), ${r.errors} erreur(s). ${r.messages.join(' | ')}`;
  } catch (e) {
    msg.value = '⚠️ ' + (e.message || 'Erreur');
  }
  busy.value = false;
  await loadAll();
}

async function removeSource(s) {
  if (!confirm(`Supprimer la source ${s.name} ?`)) return;
  await api.del(`/api/admin/sources/${s.id}`);
  await loadAll();
}

async function saveHours() {
  await api.put('/api/admin/settings', { auto_import_hours: Number(hours.value) });
  msg.value = hours.value ? `Mise à jour automatique toutes les ${hours.value} h` : 'Mise à jour automatique désactivée';
}
</script>

<template>
  <div class="space-y-5">
    <div class="card space-y-3 p-4">
      <h2 class="text-lg font-semibold">Importer une recette</h2>
      <p class="text-sm text-stone-500">
        Colle l'adresse d'un site de recettes, ou d'une vidéo TikTok, Instagram ou YouTube.
        « Importer » analyse la légende avec l'IA (la recette doit y être écrite).
        « Enregistrer sans IA » garde seulement le lien et la vidéo : tu saisis ensuite les ingrédients toi-même dans la fiche.
      </p>
      <div class="flex flex-wrap gap-2">
        <input v-model="url" class="input min-w-0 flex-1" placeholder="https://…" @keyup.enter="importOne" />
        <button class="btn-primary" :disabled="busy" @click="importOne">Importer</button>
        <button class="btn-ghost" :disabled="busy" @click="saveLink">Enregistrer sans IA</button>
      </div>
    </div>

    <div class="card space-y-3 p-4">
      <h2 class="text-lg font-semibold">
        Réglages IA
        <span class="ml-2 text-sm font-normal" :class="ai.configured ? 'text-green-600' : 'text-red-500'">
          {{ ai.configured ? '● clé configurée' : '● clé manquante' }}
        </span>
      </h2>
      <p class="text-sm text-stone-500">
        Compatible avec toute API au format OpenAI (Mammouth, OpenAI…). La clé reste sur ton serveur.
      </p>
      <div class="flex flex-wrap gap-2">
        <input v-model="ai.base_url" class="input flex-1" placeholder="https://api.mammouth.ai/v1" />
        <input v-model="ai.model" class="input w-48" placeholder="Modèle (gpt-4.1)" />
      </div>
      <div class="flex flex-wrap gap-2">
        <input v-model="ai.key" type="password" autocomplete="off" class="input flex-1"
               :placeholder="ai.configured ? 'Nouvelle clé (laisser vide pour garder l’actuelle)' : 'Clé API'" />
        <button class="btn-ghost" @click="saveAi">Enregistrer</button>
      </div>
    </div>

    <div class="card space-y-3 p-4">
      <h2 class="text-lg font-semibold">Sites sources</h2>
      <p class="text-sm text-stone-500">Ajoute un site : ses recettes seront importées automatiquement.</p>
      <div class="flex flex-wrap gap-2">
        <input v-model="form.name" class="input" placeholder="Nom (ex : Marmiton)" />
        <input v-model="form.url" class="input flex-1" placeholder="https://www.marmiton.org" />
        <select v-model="form.kind" class="input">
          <option value="sitemap">Site entier (sitemap)</option>
          <option value="page">Une seule page</option>
        </select>
        <input v-model.number="form.max_per_run" type="number" min="1" class="input w-24" title="Recettes max par import" />
        <button class="btn-primary" @click="addSource">Ajouter</button>
      </div>

      <ul class="divide-y divide-stone-100">
        <li v-for="s in sources" :key="s.id" class="flex flex-wrap items-center justify-between gap-2 py-2">
          <div>
            <div class="font-medium">{{ s.name }}</div>
            <div class="text-xs text-stone-500">{{ s.url }} · max {{ s.max_per_run }} par import · dernier : {{ s.last_run || 'jamais' }}</div>
          </div>
          <div class="flex gap-2">
            <button class="btn-primary" :disabled="busy" @click="runSource(s)">Importer maintenant</button>
            <button class="btn-ghost" @click="removeSource(s)">Supprimer</button>
          </div>
        </li>
      </ul>
    </div>

    <div class="card flex flex-wrap items-center gap-3 p-4">
      <span>Mise à jour automatique toutes les</span>
      <input v-model.number="hours" type="number" min="0" class="input w-24" />
      <span>heures (0 = désactivée)</span>
      <button class="btn-ghost" @click="saveHours">Enregistrer</button>
    </div>

    <p v-if="msg" class="card p-4 text-sm">{{ msg }}</p>
  </div>
</template>
