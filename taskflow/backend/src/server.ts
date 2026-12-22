import express from 'express';
import { resolve } from 'node:path';
import { pool, query } from './db.ts';
import { errorHandler } from './middleware/error.ts';
import { authRoutes } from './routes/auth.routes.ts';
import { projectRoutes } from './routes/project.routes.ts';
import { workspaceRoutes } from './routes/workspace.routes.ts';

const app = express();
const origin = process.env.CORS_ORIGIN ?? 'http://localhost:5173';

app.disable('x-powered-by');
// Aktifkan hanya bila server berada di belakang satu reverse proxy.
if (process.env.TRUST_PROXY === 'true') app.set('trust proxy', 1);
app.use((req, res, next) => {
  res.set({
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
  });
  if (req.method === 'OPTIONS') { res.sendStatus(204); return; }
  next();
});
app.use(express.json({ limit: '100kb' }));
app.get('/api/health', async (_req, res) => {
  await query('SELECT 1');
  res.json({ ok: true });
});
app.use('/api/auth', authRoutes);
app.use('/api/workspaces/:workspaceId/projects', projectRoutes);
app.use('/api/workspaces', workspaceRoutes);
// Produksi: server yang sama menyajikan hasil build frontend.
if (process.env.STATIC_DIR) {
  const dir = resolve(process.env.STATIC_DIR);
  app.use((_req, res, next) => {
    res.set('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'");
    next();
  });
  app.use(express.static(dir));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) { next(); return; }
    res.sendFile('index.html', { root: dir });
  });
}
app.use((_req, res) => { res.status(404).json({ error: 'Tidak ditemukan' }); });
app.use(errorHandler);

const port = Number(process.env.PORT) || 3000;
const server = app.listen(port, () => console.log(`API berjalan di http://localhost:${port}`));
process.on('SIGTERM', () => server.close(() => { void pool.end?.(); process.exit(0); }));
