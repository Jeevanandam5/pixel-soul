import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { giftApi } from './server/vitePlugin.js';

// The built page may only talk to its own origin, so nothing can be sent
// elsewhere even by mistake. Left out in dev, where hot reload needs more.
const contentPolicy = {
  name: 'content-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      injectTo: 'head-prepend',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: [
          "default-src 'self'",
          "img-src 'self' blob: data:",
          "media-src 'self' blob:",
          "style-src 'self' 'unsafe-inline'",
          "font-src 'self' data:",
          "connect-src 'self'",
          "form-action 'none'",
          "base-uri 'none'",
          "object-src 'none'",
        ].join('; '),
      },
    },
  ],
};

export default defineConfig({
  base: '/', // absolute, so /admin loads the same files
  plugins: [react(), contentPolicy, giftApi()],
});
