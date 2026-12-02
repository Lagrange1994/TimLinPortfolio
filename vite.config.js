import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

const projectEntries = {};
for (let i = 1; i <= 13; i++) {
  const num = String(i).padStart(2, '0');
  projectEntries[`project_${num}`] = path.resolve(__dirname, `project_${num}.html`);
}

// Serve the /api/chat serverless handler during `vite dev`. In production the
// same logic runs as a Vercel function (api/chat.ts); locally Vite has no
// backend, so we mount the shared core (api/_chat-core.ts) as middleware.
function devChatApi() {
  return {
    name: 'dev-chat-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url || '').split('?')[0];
        if (url !== '/api/chat') return next();
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          return res.end(JSON.stringify({ error: 'Method not allowed' }));
        }
        // Accumulate raw Buffer chunks and decode once at the end — decoding
        // each chunk individually (`raw += chunk`) corrupts multi-byte UTF-8
        // characters (e.g. Chinese) that straddle a chunk boundary, which in
        // turn made injection-pattern matching unreliable on CJK input.
        const chunks = [];
        req.on('data', (c) => { chunks.push(c); });
        req.on('end', async () => {
          res.setHeader('Content-Type', 'application/json');
          try {
            const raw = Buffer.concat(chunks).toString('utf8');
            const { generateReply, getClientId } = await server.ssrLoadModule('/api/_chat-core.ts');
            let question = '';
            let lang = '';
            try {
              const parsed = JSON.parse(raw || '{}');
              question = parsed.question;
              lang = parsed.lang;
            } catch { /* ignore */ }
            const result = await generateReply(question, lang, getClientId(req.headers));
            Object.entries(result.headers ?? {}).forEach(([key, value]) => res.setHeader(key, value));
            res.statusCode = result.status;
            res.end(JSON.stringify(result.body));
          } catch (e) {
            server.config.logger.error('[dev-chat-api] ' + (e && e.stack ? e.stack : e));
            res.statusCode = 500;
            res.end(JSON.stringify({ error: '服務暫時無法使用，請直接透過聯絡表單聯繫 Tim。' }));
          }
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), devChatApi()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  publicDir: 'public',
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        ...projectEntries,
        // Standalone component demo, not linked from the homepage.
        'chapter-progress-demo': path.resolve(__dirname, 'chapter-progress-demo.html'),
      },
    },
  },
});
