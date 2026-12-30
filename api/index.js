// Vercel entry point. vercel.json sends every /api/... request here.
import { createApi } from '../server/api.js';

const api = createApi({ uri: process.env.MONGODB_URI, frontendUrl: process.env.FRONTEND_URL });

export default function handler(req, res) {
  const url = new URL(req.url, 'http://local');
  const route = url.searchParams.get('route') ?? url.pathname.replace(/^\/api\//, '');
  return api(req, res, route);
}
