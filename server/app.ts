import { serveStatic } from '@hono/node-server/serve-static';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { getHobby } from '../src/data/hobbies';
import { parseState } from '../src/lib/state';
import { AiError, aiEnabled, aiRemaining, coachAnswer, matchFromWords, reflectOnWeek, takeAiCredit, type PastDay, type WeekDay } from './ai';
import {
  type AppEnv,
  checkPassword,
  clearAttempts,
  createUser,
  endSession,
  findUserByEmail,
  hashPassword,
  loadUser,
  requireUser,
  startSession,
  tooManyAttempts,
  validEmail,
} from './auth';
import { count, db, text } from './db';
import { config } from './env';

const app = new Hono<AppEnv>();

/* ---------- Request helpers ---------- */

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const int = (v: unknown, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null;

async function body(c: Context): Promise<Obj | null> {
  try {
    const value: unknown = await c.req.json();
    return isObj(value) ? value : null;
  } catch {
    return null;
  }
}

function clientIp(c: Context): string {
  return c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
}

function me(c: Context<AppEnv>): { id: string; email: string; name: string } {
  const user = c.get('user');
  if (!user) throw new Error('requireUser must run first');
  return user;
}

/* ---------- Every API request ---------- */

app.use('/api/*', bodyLimit({ maxSize: 1024 * 1024, onError: (c) => c.json({ error: 'That request is too large.' }, 413) }));

/* Changes must be sent as JSON: a plain form on another site cannot do that, which blocks cross-site requests. */
app.use('/api/*', async (c, next) => {
  if (c.req.method !== 'GET' && !c.req.header('content-type')?.includes('application/json')) {
    return c.json({ error: 'Send JSON.' }, 415);
  }
  return next();
});

app.use('/api/*', loadUser);

app.get('/api/health', (c) => c.json({ ok: true }));

/* ---------- Accounts ---------- */

app.get('/api/me', (c) => {
  const user = c.get('user');
  return c.json({
    user,
    ai: { enabled: aiEnabled(), remaining: user ? aiRemaining(user.id) : 0, dailyLimit: config.aiDailyLimit },
  });
});

app.post('/api/auth/signup', async (c) => {
  const b = await body(c);
  const email = str(b?.email, 254).toLowerCase();
  const name = str(b?.name, 60);
  const password = typeof b?.password === 'string' ? b.password : '';
  if (!validEmail(email)) return c.json({ error: 'Enter a valid email address.' }, 400);
  if (password.length < 8 || password.length > 200) return c.json({ error: 'Use a password of at least 8 characters.' }, 400);
  if (tooManyAttempts(`signup:${clientIp(c)}`)) return c.json({ error: 'Too many tries. Wait a few minutes.' }, 429);
  if (findUserByEmail(email)) return c.json({ error: 'That email already has an account. Sign in instead.' }, 409);
  const user = createUser(email, name, await hashPassword(password));
  startSession(c, user.id);
  return c.json({ user }, 201);
});

app.post('/api/auth/login', async (c) => {
  const b = await body(c);
  const email = str(b?.email, 254).toLowerCase();
  const password = typeof b?.password === 'string' ? b.password : '';
  const key = `login:${clientIp(c)}:${email}`;
  if (tooManyAttempts(key)) return c.json({ error: 'Too many tries. Wait a few minutes.' }, 429);
  const found = findUserByEmail(email);
  if (!found || !(await checkPassword(password, found.passHash))) {
    return c.json({ error: 'That email and password do not match.' }, 401);
  }
  clearAttempts(key);
  startSession(c, found.id);
  return c.json({ user: { id: found.id, email: found.email, name: found.name } });
});

app.post('/api/auth/logout', (c) => {
  endSession(c);
  return c.json({ ok: true });
});

app.post('/api/account/delete', requireUser, async (c) => {
  const user = me(c);
  const b = await body(c);
  const found = findUserByEmail(user.email);
  const password = typeof b?.password === 'string' ? b.password : '';
  if (!found || !(await checkPassword(password, found.passHash))) return c.json({ error: 'That password is not right.' }, 401);
  endSession(c);
  db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
  return c.json({ ok: true });
});

/* ---------- Saved data: the whole app state, versioned ---------- */

app.get('/api/state', requireUser, (c) => {
  const row = db.prepare('SELECT json, version, updated_at FROM states WHERE user_id = ?').get(me(c).id);
  if (!row) return c.json({ state: null, version: 0, updatedAt: null });
  return c.json({ state: JSON.parse(text(row, 'json')) as unknown, version: count(row, 'version'), updatedAt: text(row, 'updated_at') });
});

app.put('/api/state', requireUser, async (c) => {
  const userId = me(c).id;
  const b = await body(c);
  const state = parseState(b?.state);
  const baseVersion = int(b?.baseVersion, 0, Number.MAX_SAFE_INTEGER);
  if (!state || baseVersion === null) return c.json({ error: 'That is not Sampler data.' }, 400);

  const row = db.prepare('SELECT json, version FROM states WHERE user_id = ?').get(userId);
  const current = row ? count(row, 'version') : 0;
  if (current !== baseVersion) {
    /* Another device saved first: send back its copy so this one can catch up. */
    return c.json({ error: 'conflict', state: row ? (JSON.parse(text(row, 'json')) as unknown) : null, version: current }, 409);
  }
  const version = current + 1;
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO states (user_id, json, version, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET json = excluded.json, version = excluded.version, updated_at = excluded.updated_at',
  ).run(userId, JSON.stringify(state), version, now);
  return c.json({ version, updatedAt: now });
});

/* ---------- AI (Gemini, server side only) ---------- */

app.use('/api/ai/*', requireUser, async (c, next) => {
  if (!aiEnabled()) return c.json({ error: 'AI is not set up on this server yet.' }, 503);
  if (aiRemaining(me(c).id) <= 0) return c.json({ error: `You have used today’s ${config.aiDailyLimit} AI answers. More tomorrow.` }, 429);
  return next();
});

app.post('/api/ai/match', async (c) => {
  const words = str((await body(c))?.text, 800);
  if (words.length < 10) return c.json({ error: 'Write a sentence or two about yourself first.' }, 400);
  takeAiCredit(me(c).id);
  return c.json({ ...(await matchFromWords(words)), remaining: aiRemaining(me(c).id) });
});

app.post('/api/ai/coach', async (c) => {
  const b = await body(c);
  const hobby = getHobby(str(b?.hobbyId, 40));
  const day = int(b?.day, 1, 14);
  const question = str(b?.question, 500);
  if (!hobby || day === null) return c.json({ error: 'Unknown hobby or day.' }, 400);
  if (question.length < 3) return c.json({ error: 'Type a question first.' }, 400);
  const past: PastDay[] = (Array.isArray(b?.past) ? b.past : []).slice(0, 14).flatMap((p): PastDay[] => {
    const d = isObj(p) ? int(p.day, 1, 14) : null;
    if (!isObj(p) || d === null) return [];
    return [{ day: d, enjoyment: int(p.enjoyment, 0, 5) ?? 0, minutes: int(p.minutes, 0, 600) ?? 0, note: str(p.note, 300) }];
  });
  takeAiCredit(me(c).id);
  return c.json({ ...(await coachAnswer(hobby, day, question, past)), remaining: aiRemaining(me(c).id) });
});

app.post('/api/ai/reflect', async (c) => {
  const b = await body(c);
  const hobby = getHobby(str(b?.hobbyId, 40));
  if (!hobby) return c.json({ error: 'Unknown hobby.' }, 400);
  const days: WeekDay[] = (Array.isArray(b?.days) ? b.days : []).slice(0, 14).flatMap((d): WeekDay[] => {
    const n = isObj(d) ? int(d.day, 1, 14) : null;
    if (!isObj(d) || n === null) return [];
    return [{ day: n, done: d.done === true, minutes: int(d.minutes, 0, 600) ?? 0, enjoyment: int(d.enjoyment, 0, 5) ?? 0, note: str(d.note, 300) }];
  });
  if (!days.some((d) => d.done)) return c.json({ error: 'Finish at least one day first.' }, 400);
  takeAiCredit(me(c).id);
  return c.json({ ...(await reflectOnWeek(hobby, days)), remaining: aiRemaining(me(c).id) });
});

app.all('/api/*', (c) => c.json({ error: 'Not found.' }, 404));

/* ---------- The built site, in production ---------- */

if (config.production) {
  app.use('/*', serveStatic({ root: './dist' }));
  app.get('*', serveStatic({ path: './dist/index.html' }));
}

app.onError((err, c) => {
  if (err instanceof AiError) return c.json({ error: err.message }, err.status);
  console.error('[server]', err);
  return c.json({ error: 'Something went wrong on our side.' }, 500);
});

export { app };
