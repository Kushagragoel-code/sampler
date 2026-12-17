import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5190,
    strictPort: true,
    /* The API runs on its own port in development; the site calls it through /api. */
    proxy: { '/api': 'http://localhost:5191' },
  },
  build: { target: 'es2022' },
});
