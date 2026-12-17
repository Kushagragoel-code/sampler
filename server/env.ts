import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/* Settings come from the environment, or from a .env file next to package.json. */
const envFile = resolve(process.cwd(), '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

function int(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

const production = process.env.NODE_ENV === 'production';

export const config = {
  /* In production the host sets PORT. In development the API keeps to its own port, 5191, which the Vite site proxies /api to. */
  port: production ? int(process.env.PORT, 5191) : int(process.env.API_PORT, 5191),
  production,
  dataDir: resolve(process.cwd(), process.env.DATA_DIR ?? 'data'),
  geminiKey: (process.env.GEMINI_API_KEY ?? '').trim(),
  geminiModel: (process.env.GEMINI_MODEL ?? '').trim() || 'gemini-3.8-flash',
  /** AI requests each account may make per day. */
  aiDailyLimit: int(process.env.AI_DAILY_LIMIT, 40),
} as const;
