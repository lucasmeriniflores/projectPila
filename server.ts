import 'dotenv/config';
import express from 'express';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handlePilaChatRequest } from './server/pilaAi.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '12mb' }));

  app.post('/api/pila-chat', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    try {
      const result = await handlePilaChatRequest(req.body);
      res.status(result.status).json(result.body);
    } catch (err) {
      console.error('Unhandled /api/pila-chat error:', err);
      res.status(500).json({
        errorCode: 'AI_ERROR',
        error: 'Erro interno ao processar sua mensagem no Pila IA. Tente novamente.',
      });
    }
  });

  app.all('/api/*', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.status(404).json({
      errorCode: 'API_NOT_FOUND',
      error: 'Endpoint de API não encontrado.',
    });
  });

  app.use(
    '/api',
    (
      err: { status?: number; statusCode?: number; type?: string; message?: string },
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (!err) return next();
      const status = err.status || err.statusCode || 400;
      if (err.type === 'entity.too.large' || status === 413) {
        return res.status(413).json({
          errorCode: 'IMAGE_TOO_LARGE',
          error: 'O arquivo enviado é muito grande para o servidor. Recorte a print ou envie um PDF menor.',
        });
      }
      return res.status(status).json({
        errorCode: 'INVALID_BODY',
        error: 'Não foi possível ler os dados enviados para a API.',
      });
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Pila server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Pila server:', err);
  process.exit(1);
});
