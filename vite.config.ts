import { defineConfig } from 'vite';

/* Vercel sets VERCEL=1 while building. It hosts only the static site, so the build is told not to look for the API server. */
const staticHost = Boolean(process.env.VERCEL) || process.env.SAMPLER_STATIC === '1';

export default defineConfig({
  define: { __STATIC_HOST__: JSON.stringify(staticHost) },
  server: {
    port: 5190,
    strictPort: true,
    /* The API runs on its own port in development; the site calls it through /api. */
    proxy: { '/api': 'http://localhost:5191' },
  },
  build: { target: 'es2022' },
});
