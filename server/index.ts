import { serve } from '@hono/node-server';
import { aiEnabled } from './ai';
import { app } from './app';
import { config } from './env';

serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`Sampler server on http://localhost:${info.port}  (AI ${aiEnabled() ? `on, ${config.geminiModel}` : 'off: set GEMINI_API_KEY in .env'})`);
});
