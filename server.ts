import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { processSolicitudSubmission } from './server/solicitudesHandler';

const PORT = 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // Centralized form intake endpoint -> Google Apps Script / Google Sheets
  app.post('/api/solicitudes', async (req, res) => {
    const result = await processSolicitudSubmission(req.body, {
      GOOGLE_APPS_SCRIPT_WEBHOOK_URL: process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL,
      GOOGLE_APPS_SCRIPT_SECRET: process.env.GOOGLE_APPS_SCRIPT_SECRET,
    });
    res.setHeader('Cache-Control', 'no-store');
    res.status(result.status).json(result.body);
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PRIAMO server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
