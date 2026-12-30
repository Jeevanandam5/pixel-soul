// Runs the API inside `npm run dev` and `npm run preview`.
import { loadEnv } from 'vite';
import { createApi } from './api.js';

export function giftApi() {
  let config;
  const mount = (server) => {
    // Vite lets process.env win over .env, so forget what an earlier start of
    // this server copied there, or an edited .env would never be picked up.
    const copied = (globalThis.giftEnvKeys ??= new Set());
    copied.forEach((key) => delete process.env[key]);
    const env = loadEnv(config.mode, config.root, ['MONGODB_', 'FRONTEND_']);
    for (const [key, value] of Object.entries(env)) {
      if (key in process.env) continue; // set in the shell, which wins
      process.env[key] = value;
      copied.add(key);
    }
    const api = createApi({ uri: process.env.MONGODB_URI, frontendUrl: process.env.FRONTEND_URL });
    server.middlewares.use('/api/', (req, res) => api(req, res, req.url.slice(1).split('?')[0]));
  };
  return {
    name: 'gift-api',
    configResolved(resolved) {
      config = resolved;
    },
    configureServer: mount,
    configurePreviewServer: mount,
  };
}
