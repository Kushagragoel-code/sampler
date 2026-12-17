import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { Context, MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { config } from './env';
import { count, db, text } from './db';

const scryptAsync = promisify(scrypt) as (password: string, salt: Buffer, keylen: number) => Promise<Buffer>;

export const COOKIE = 'sampler_sid';
const SESSION_DAYS = 30;

export interface User {
  id: string;
  email: string;
  name: string;
}

export type AppEnv = { Variables: { user: User | null } };

/* ---------- Passwords: scrypt with a random salt per account ---------- */

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export async function checkPassword(password: string, stored: string): Promise<boolean> {
  const [kind, saltHex, hashHex] = stored.split('$');
  if (kind !== 'scrypt' || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = await scryptAsync(password, Buffer.from(saltHex, 'hex'), expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/* ---------- Sessions: random token in an httpOnly cookie, only its hash stored ---------- */

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function startSession(c: Context, userId: string): void {
  const token = randomBytes(32).toString('base64url');
  const expires = Date.now() + SESSION_DAYS * 86_400_000;
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(sha256(token), userId, expires);
  setCookie(c, COOKIE, token, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: config.production,
    path: '/',
    maxAge: SESSION_DAYS * 86_400,
  });
}

export function endSession(c: Context): void {
  const token = getCookie(c, COOKIE);
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
  deleteCookie(c, COOKIE, { path: '/' });
}

/** Puts the signed-in user (or null) on the request. */
export const loadUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  c.set('user', null);
  const token = getCookie(c, COOKIE);
  if (token) {
    const row = db
      .prepare('SELECT u.id, u.email, u.name, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?')
      .get(sha256(token));
    if (row && count(row, 'expires_at') > Date.now()) {
      c.set('user', { id: text(row, 'id'), email: text(row, 'email'), name: text(row, 'name') });
    } else if (row) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
    }
  }
  await next();
};

/** Rejects the request unless someone is signed in. */
export const requireUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!c.get('user')) return c.json({ error: 'Please sign in first.' }, 401);
  return next();
};

/* ---------- Accounts ---------- */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validEmail(email: string): boolean {
  return email.length <= 254 && EMAIL.test(email);
}

export function findUserByEmail(email: string): (User & { passHash: string }) | null {
  const row = db.prepare('SELECT id, email, name, pass_hash FROM users WHERE email = ?').get(email);
  if (!row) return null;
  return { id: text(row, 'id'), email: text(row, 'email'), name: text(row, 'name'), passHash: text(row, 'pass_hash') };
}

export function createUser(email: string, name: string, passHash: string): User {
  const id = randomUUID();
  db.prepare('INSERT INTO users (id, email, name, pass_hash, created_at) VALUES (?, ?, ?, ?, ?)').run(id, email, name, passHash, new Date().toISOString());
  return { id, email, name };
}

/* ---------- Sign-in attempt limit: 10 tries per 15 minutes per address and email ---------- */

const attempts = new Map<string, { n: number; resetAt: number }>();

export function tooManyAttempts(key: string): boolean {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < now) {
    attempts.set(key, { n: 1, resetAt: now + 15 * 60_000 });
    return false;
  }
  entry.n += 1;
  return entry.n > 10;
}

export function clearAttempts(key: string): void {
  attempts.delete(key);
}
