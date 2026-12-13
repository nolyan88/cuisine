import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import App from './App.vue'
import Login from './pages/Login.vue'
import Recipes from './pages/Recipes.vue'
import RecipeDetail from './pages/RecipeDetail.vue'
import { session } from './session.js'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/recettes' },
    { path: '/login', component: Login },
    { path: '/recettes', component: Recipes },
    { path: '/recettes/:id', component: RecipeDetail }
  ]
})

createApp(App).use(router).mount('#app')

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
}
