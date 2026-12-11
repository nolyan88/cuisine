import { reactive } from 'vue';
import { api } from './api.js';

export const session = reactive({ user: null, ready: false });

export async function loadSession() {
  try {
    session.user = (await api.get('/api/auth/me')) || null;
  } catch {
    session.user = null;
  }
  session.ready = true;
}

export async function doLogin(username, password) {
  session.user = await api.post('/api/auth/login', { username, password });
}

export async function doLogout() {
  await api.post('/api/auth/logout');
  session.user = null;
}
