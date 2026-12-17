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
        <section class="k-section k-section-ing md:col-span-1">
          <div class="mb-1 flex items-center justify-between gap-2">
            <h2 class="k-section-title" style="border: 0; margin: 0; padding: 0">Ingrédients ({{ r.servings }} pers.)</h2>
            <button v-if="r.ingredients.length" type="button" class="k-btn k-btn-reset k-btn-sm" @click="resetChecks">
              ↺ Réinitialiser
            </button>
          </div>
          <p v-if="r.ingredients.length" class="mb-3 text-xs k-muted">Coche ce que tu as déjà à la maison.</p>
          <p v-else class="mb-3 text-sm k-muted">
            Aucun ingrédient pour l'instant.<span v-if="isAdmin"> Utilise « Modifier la recette » pour les saisir.</span>
          </p>
          <ul class="space-y-2 text-sm">
            <li v-for="i in r.ingredients" :key="i.id">
              <label class="k-row" :class="have[i.id] ? 'k-row-done' : ''">
                <input type="checkbox" class="mt-1" :checked="have[i.id]" @change="toggle(i); remember(i)" />
                <span>{{ i.qty ?? '' }} {{ i.unit }} {{ i.name }}</span>
              </label>
            </li>
          </ul>
          <button v-if="r.ingredients.length" class="k-btn k-btn-main k-btn-full mt-4" @click="addMissing">
            🛒 Ajouter le reste aux courses
          </button>
          <p v-if="msg" class="mt-2 text-sm">{{ msg }}
            <RouterLink to="/courses" class="underline">Voir la liste</RouterLink>
          </p>
        </section>

        <section class="k-section k-section-prep md:col-span-2">
          <h2 class="k-section-title">Préparation</h2>
          <p v-if="!r.steps.length" class="text-sm k-muted">Pas d'étapes : regarde la vidéo ci-dessus.</p>
          <ol class="space-y-3 text-sm">
            <li v-for="(s, n) in r.steps" :key="s.id" class="k-step">
              <span class="k-step-num">{{ n + 1 }}</span>
              <span>{{ s.text }}<em v-if="s.timer_seconds" class="ml-1 k-muted">({{ Math.round(s.timer_seconds / 60) }} min)</em></span>
            </li>
          </ol>
        </section>
      </div>
    </article>
  </div>
</template>
