/*
 * The signed-in account and cloud saving.
 * The app always works on this device first; when someone is signed in, every change
 * is also saved to their account, and other devices' changes are merged in.
 */
import { api, ApiError } from './api';
import { mergeStates, parseState } from './lib/state';
import { store } from './store';
import type { AppState } from './types';

export interface AccountUser {
  id: string;
  email: string;
  name: string;
}

export type SyncStatus = 'offline' | 'saving' | 'saved' | 'error';

interface AccountState {
  /** False until the first check with the server finishes. */
  ready: boolean;
  /** The server could be reached at all. */
  online: boolean;
  user: AccountUser | null;
  ai: { enabled: boolean; remaining: number; dailyLimit: number };
  sync: SyncStatus;
  savedAt: string | null;
}

const state: AccountState = {
  ready: false,
  online: false,
  user: null,
  ai: { enabled: false, remaining: 0, dailyLimit: 0 },
  sync: 'offline',
  savedAt: null,
};

const listeners = new Set<() => void>();

export function account(): Readonly<AccountState> {
  return state;
}

export function onAccountChange(fn: () => void): void {
  listeners.add(fn);
}

function changed(): void {
  for (const fn of listeners) fn();
}

/** Redraw the page after something account- or AI-related changed. */
export const redraw = changed;

/* ---------- Cloud saving ---------- */

let version = 0;
let applying = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let pushing = false;
let again = false;

function apply(next: AppState): void {
  applying = true;
  store.replace(next);
  applying = false;
}

async function push(): Promise<void> {
  if (!state.user) return;
  if (pushing) {
    again = true;
    return;
  }
  pushing = true;
  state.sync = 'saving';
  changed();
  try {
    const res = await api<{ version: number; updatedAt: string }>('PUT', '/state', { state: store.get(), baseVersion: version });
    version = res.version;
    state.sync = 'saved';
    state.savedAt = res.updatedAt;
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) {
      /* Another device saved first: merge its copy in, then save the result. */
      const theirs = parseState(err.data.state);
      version = typeof err.data.version === 'number' ? err.data.version : version;
      if (theirs) apply(mergeStates(store.get(), theirs));
      again = true;
    } else if (err instanceof ApiError && err.status === 401) {
      state.user = null;
      state.sync = 'offline';
    } else {
      state.sync = 'error';
    }
  } finally {
    pushing = false;
    changed();
    if (again) {
      again = false;
      void push();
    }
  }
}

store.onSave(() => {
  if (applying || !state.user) return;
  clearTimeout(timer);
  timer = setTimeout(() => void push(), 800);
});

/** After signing in: fetch the account's copy, merge this device's data into it, save. */
async function pull(): Promise<void> {
  const res = await api<{ state: unknown; version: number }>('GET', '/state');
  version = res.version;
  const theirs = parseState(res.state);
  if (theirs) apply(mergeStates(theirs, store.get()));
  await push();
}

/* ---------- Session ---------- */

async function refresh(): Promise<void> {
  const res = await api<{ user: AccountUser | null; ai: AccountState['ai'] }>('GET', '/me');
  state.online = true;
  state.user = res.user;
  state.ai = res.ai;
}

/** Call once at start-up. Works without a server: the app then stays on this device only. */
/** True on a static host such as Vercel, where the Sampler server is not part of the deployment. */
export const staticHost = __STATIC_HOST__;

export async function initAccount(): Promise<void> {
  if (staticHost) {
    state.ready = true;
    changed();
    return;
  }
  try {
    await refresh();
    if (state.user) await pull();
  } catch {
    state.online = false;
  }
  state.ready = true;
  changed();
}

export async function signUp(email: string, password: string, name: string): Promise<void> {
  await api('POST', '/auth/signup', { email, password, name });
  await refresh();
  await pull();
  changed();
}

export async function signIn(email: string, password: string): Promise<void> {
  await api('POST', '/auth/login', { email, password });
  await refresh();
  await pull();
  changed();
}

export async function signOut(): Promise<void> {
  await api('POST', '/auth/logout', {});
  state.user = null;
  state.sync = 'offline';
  version = 0;
  await refresh().catch(() => undefined);
  changed();
}

export async function deleteAccount(password: string): Promise<void> {
  await api('POST', '/account/delete', { password });
  state.user = null;
  state.sync = 'offline';
  version = 0;
  changed();
}

/** Keeps the AI allowance shown in the app in step with the server. */
export function setAiRemaining(n: number): void {
  state.ai.remaining = n;
}
