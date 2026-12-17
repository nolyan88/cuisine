import { createApp } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import App from './App.vue';
import './style.css';

// A COMPLETER : reprends ici tes autres imports de vues
// (accueil, connexion, courses, admin, etc.) tels qu'ils etaient avant.
import Share from './views/Share.vue';
import RecipeDetail from './views/RecipeDetail.vue';

const routes = [
  // A COMPLETER : reprends ici tes autres routes existantes
  { path: '/partage', component: Share },
  { path: '/recette/:id', component: RecipeDetail },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

createApp(App).use(router).mount('#app');

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
