import { createApp } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import App from './App.vue';
import './style.css';
import Login from './views/Login.vue';
import Recipes from './views/Recipes.vue';
import RecipeDetail from './views/RecipeDetail.vue';
import Shopping from './views/Shopping.vue';
import Admin from './views/Admin.vue';
import Settings from './views/Settings.vue';
import Share from './views/Share.vue';
import { loadTheme } from './theme.js';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: Recipes },
    { path: '/recette/:id', component: RecipeDetail, props: true },
    { path: '/courses', component: Shopping },
    { path: '/admin', component: Admin },
    { path: '/parametres', component: Settings },
    { path: '/partage', component: Share },
    { path: '/login', component: Login },
  ],
});

createApp(App).use(router).mount('#app');
loadTheme();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
