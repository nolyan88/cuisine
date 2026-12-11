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
import { startScheduler } from './scheduler.js';
  session.user = null;
}
