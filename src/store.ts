import type { AppState } from './types';
import { defaultState, parseState } from './lib/state';

export { defaultState, parseState };

const KEY = 'sampler.v1';

function load(): AppState {
  try {
    const text = localStorage.getItem(KEY);
    if (!text) return defaultState();
    return parseState(JSON.parse(text)) ?? defaultState();
  } catch {
    return defaultState();
  }
}

type Listener = () => void;

class Store {
  private state: AppState = load();
  private listeners = new Set<Listener>();
  private saveListeners = new Set<Listener>();

  get(): AppState {
    return this.state;
  }

  /** Change the state. Pass `silent` to save without redrawing the page. */
  update(change: (draft: AppState) => void, options: { silent?: boolean } = {}): void {
    change(this.state);
    this.persist();
    if (!options.silent) for (const l of this.listeners) l();
  }

  replace(next: AppState): void {
    this.state = next;
    this.persist();
    for (const l of this.listeners) l();
  }

  /** Called after every change is saved, silent ones included (used by cloud sync). */
  onSave(listener: Listener): () => void {
    this.saveListeners.add(listener);
    return () => this.saveListeners.delete(listener);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private persist(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.state));
    } catch {
      /* storage full or blocked: the app keeps working for this visit */
    }
    for (const l of this.saveListeners) l();
  }
}

export const store = new Store();

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
