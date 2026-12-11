import { reactive } from 'vue';
import { api } from './api.js';

export const session = reactive({ user: null, ready: false });

export async function loadSession() {
  try {
    const r = await api.get('/api/me');
    session.user = r.user || r;
  } catch {
    session.user = null;
  }
  session.ready = true;
}

export async function doLogin(username, password) {
  const r = await api.post('/api/login', { username, password });
  session.user = r.user || r;
}

export async function doLogout() {
  await api.post('/api/logout');
  session.user = null;
}
