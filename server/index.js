import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import fastifyStatic from '@fastify/static';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { db, DATA_DIR } from './db.js';
import { ensureAdmin, login, logout, userFromToken, createUser, changePassword } from './auth.js';
import recipesRoutes from './routes/recipes.js';
import adminRoutes from './routes/admin.js';
import shoppingRoutes from './routes/shopping.js';
import { startScheduler } from './scheduler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8080);

const app = Fastify({ logger: true, trustProxy: true, bodyLimit: 10 * 1024 * 1024 });
await app.register(cookie);

ensureAdmin();

// Authentification : lit le cookie de session sur chaque requête
app.decorateRequest('user', null);
app.addHook('onRequest', async (req) => {
  req.user = userFromToken(req.cookies?.session);
});

app.decorate('requireUser', async (req, reply) => {
  if (!req.user) return reply.code(401).send({ error: 'Non connecté' });
});
app.decorate('requireAdmin', async (req, reply) => {
  if (!req.user) return reply.code(401).send({ error: 'Non connecté' });
  if (req.user.role !== 'admin') return reply.code(403).send({ error: 'Réservé à l’administrateur' });
});

// --- Auth ---
app.post('/api/auth/login', async (req, reply) => {
  const { username, password } = req.body || {};
  const result = login(String(username || ''), String(password || ''));
  if (!result) return reply.code(401).send({ error: 'Identifiants invalides' });
  reply.setCookie('session', result.token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: req.protocol === 'https',
    maxAge: 30 * 86400,
  });
  return result.user;
});

app.post('/api/auth/logout', async (req, reply) => {
  if (req.cookies?.session) logout(req.cookies.session);
  reply.clearCookie('session', { path: '/' });
  return { ok: true };
});

app.get('/api/auth/me', async (req) => req.user || null);

app.post('/api/auth/password', { preHandler: app.requireUser }, async (req, reply) => {
  const { password } = req.body || {};
  if (!password || String(password).length < 8)
    return reply.code(400).send({ error: 'Mot de passe : 8 caractères minimum' });
  changePassword(req.user.id, String(password));
  reply.clearCookie('session', { path: '/' });
  return { ok: true };
});

// --- Gestion des utilisateurs (admin) ---
app.get('/api/admin/users', { preHandler: app.requireAdmin }, async () =>
  db.prepare('SELECT id, username, role, created_at FROM users ORDER BY id').all()
);

app.post('/api/admin/users', { preHandler: app.requireAdmin }, async (req, reply) => {
  const { username, password, role } = req.body || {};
  if (!username || !password || String(password).length < 8)
    return reply.code(400).send({ error: 'Nom et mot de passe (8 caractères min.) requis' });
  try {
    const id = createUser(String(username).trim(), String(password), role === 'admin' ? 'admin' : 'user');
    return { id };
  } catch {
    return reply.code(409).send({ error: 'Ce nom existe déjà' });
  }
});

app.delete('/api/admin/users/:id', { preHandler: app.requireAdmin }, async (req, reply) => {
  const id = Number(req.params.id);
  if (id === req.user.id) return reply.code(400).send({ error: 'Impossible de vous supprimer vous-même' });
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  return { ok: true };
});

app.post('/api/admin/users/:id/password', { preHandler: app.requireAdmin }, async (req, reply) => {
  const { password } = req.body || {};
  if (!password || String(password).length < 8)
    return reply.code(400).send({ error: 'Mot de passe : 8 caractères minimum' });
  changePassword(Number(req.params.id), String(password));
  return { ok: true };
});

// --- Routes métier ---
await app.register(recipesRoutes);
await app.register(adminRoutes);
await app.register(shoppingRoutes);
startScheduler(app.log);

// --- Images locales ---
await app.register(fastifyStatic, {
  root: path.join(DATA_DIR, 'images'),
  prefix: '/images/',
  maxAge: '30d',
  decorateReply: false,
});

// --- Vidéos locales (téléchargées à l'import) ---
fs.mkdirSync(path.join(DATA_DIR, 'videos'), { recursive: true });
await app.register(fastifyStatic, {
  root: path.join(DATA_DIR, 'videos'),
  prefix: '/videos/',
  maxAge: '30d',
  decorateReply: false,
});

// --- Front ---
const webDir = path.join(__dirname, '..', 'web-dist');
if (fs.existsSync(webDir)) {
  await app.register(fastifyStatic, { root: webDir, prefix: '/', wildcard: false });
  app.setNotFoundHandler((req, reply) => {
    if (req.url.startsWith('/api/')) return reply.code(404).send({ error: 'Introuvable' });
    return reply.sendFile('index.html');
  });
}

app.listen({ port: PORT, host: '0.0.0.0' });
