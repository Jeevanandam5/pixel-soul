// `npm start`: serves the built site and the API from one Node process, for
// hosts such as Render or Railway.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { createApi } from './api.js';

if (existsSync('.env')) process.loadEnvFile('.env');

const root = path.resolve(import.meta.dirname, '../dist');
const api = createApi({ uri: process.env.MONGODB_URI, frontendUrl: process.env.FRONTEND_URL });
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4',
};

createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://local');
  if (pathname.startsWith('/api/')) return api(req, res, pathname.slice(5));
  let file;
  try {
    file = path.join(root, decodeURIComponent(pathname));
  } catch {
    file = root;
  }
  if (!file.startsWith(root + path.sep) || !existsSync(file) || !statSync(file).isFile()) {
    file = path.join(root, 'index.html');
  }
  res.setHeader('content-type', TYPES[path.extname(file)] ?? 'application/octet-stream');
  return createReadStream(file).pipe(res);
}).listen(process.env.PORT || 3000, () => console.log(`Gift site on port ${process.env.PORT || 3000}`));
