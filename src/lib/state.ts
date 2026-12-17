/* Pure state parsing, shared by the browser and the server. */
import type {
  AdoptedHobby,
  AppState,
  CurrencyCode,
  DayEntry,
  Settings,
  SpendEntry,
  ThemeChoice,
  Trial,
} from '../types';
import { DEFAULT_RATES } from './money';

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function str(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}
function num(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function guessCurrency(): CurrencyCode {
  const lang = typeof navigator === 'undefined' ? '' : navigator.language;
  if (lang.endsWith('-IN')) return 'INR';
  if (lang.endsWith('-GB')) return 'GBP';
  return 'USD';
}

export function defaultState(): AppState {
  const currency = guessCurrency();
  return {
    v: 1,
    settings: { currency, rate: DEFAULT_RATES[currency], theme: 'system', reminderTime: '08:00' },
    saved: [],
    drafts: {},
    trials: [],
    hobbies: [],
    quiz: null,
  };
}

function parseSettings(raw: unknown, fallback: Settings): Settings {
  if (!isObj(raw)) return fallback;
  const currencies: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'INR'];
  const themes: ThemeChoice[] = ['light', 'dark', 'system'];
  const currency = currencies.find((c) => c === raw.currency) ?? fallback.currency;
  const theme = themes.find((t) => t === raw.theme) ?? fallback.theme;
  const rate = num(raw.rate, DEFAULT_RATES[currency]);
  const time = str(raw.reminderTime, fallback.reminderTime);
  return {
    currency,
    theme,
    rate: rate > 0 ? rate : DEFAULT_RATES[currency],
    reminderTime: /^\d{2}:\d{2}$/.test(time) ? time : fallback.reminderTime,
  };
}

function parseDay(raw: unknown): DayEntry | null {
  if (!isObj(raw)) return null;
  const entry: DayEntry = {
    done: raw.done === true,
    minutes: num(raw.minutes),
    enjoyment: num(raw.enjoyment),
    note: str(raw.note),
    completedAt: typeof raw.completedAt === 'string' ? raw.completedAt : null,
  };
  if (typeof raw.revisit === 'number') entry.revisit = raw.revisit;
  return entry;
}

function parseTrial(raw: unknown): Trial | null {
  if (!isObj(raw)) return null;
  const id = str(raw.id);
  const hobbyId = str(raw.hobbyId);
  const startedAt = str(raw.startedAt);
  if (!id || !hobbyId || !/^\d{4}-\d{2}-\d{2}$/.test(startedAt)) return null;
  const days: Record<string, DayEntry> = {};
  if (isObj(raw.days)) {
    for (const [k, v] of Object.entries(raw.days)) {
      const day = parseDay(v);
      if (day) days[k] = day;
    }
  }
  const gear: Trial['gear'] = {};
  if (isObj(raw.gear)) {
    for (const [k, v] of Object.entries(raw.gear)) {
      if (v === 'borrow' || v === 'rent' || v === 'used' || v === 'new' || v === 'skip') gear[k] = v;
    }
  }
  const status = raw.status === 'done' || raw.status === 'dropped' ? raw.status : 'active';
  const trial: Trial = { id, hobbyId, startedAt, length: raw.length === 14 ? 14 : 7, gear, days, status };
  if (isObj(raw.verdict)) {
    const d = raw.verdict.decision;
    if (d === 'keep' || d === 'extend' || d === 'park' || d === 'drop') {
      trial.verdict = {
        decision: d,
        lookForward: num(raw.verdict.lookForward, 3),
        flow: num(raw.verdict.flow, 3),
        again: num(raw.verdict.again, 3),
        decidedAt: str(raw.verdict.decidedAt, startedAt),
      };
    }
  }
  return trial;
}

function parseAdopted(raw: unknown): AdoptedHobby | null {
  if (!isObj(raw)) return null;
  const hobbyId = str(raw.hobbyId);
  if (!hobbyId) return null;
  const sessions = Array.isArray(raw.sessions)
    ? raw.sessions.flatMap((s) =>
        isObj(s) && str(s.id) && /^\d{4}-\d{2}-\d{2}$/.test(str(s.date))
          ? [{ id: str(s.id), date: str(s.date), minutes: num(s.minutes), enjoyment: num(s.enjoyment), note: str(s.note) }]
          : [],
      )
    : [];
  const spend: SpendEntry[] = Array.isArray(raw.spend)
    ? raw.spend.flatMap((s) => {
        if (!isObj(s) || !str(s.id)) return [];
        const kinds = ['borrow', 'rent', 'used', 'new', 'skip', 'class', 'supplies'] as const;
        const kind = kinds.find((k) => k === s.kind) ?? 'supplies';
        return [{ id: str(s.id), date: str(s.date), label: str(s.label), amountUsd: num(s.amountUsd), kind }];
      })
    : [];
  return {
    hobbyId,
    since: str(raw.since),
    trialId: typeof raw.trialId === 'string' ? raw.trialId : null,
    goal: str(raw.goal),
    sessions,
    spend,
  };
}

/** Turn unknown JSON into a valid state, or null if it is not Sampler data. */
export function parseState(raw: unknown): AppState | null {
  if (!isObj(raw) || raw.v !== 1) return null;
  const base = defaultState();
  const trials = Array.isArray(raw.trials) ? raw.trials.map(parseTrial).filter((t): t is Trial => t !== null) : [];
  const hobbies = Array.isArray(raw.hobbies)
    ? raw.hobbies.map(parseAdopted).filter((h): h is AdoptedHobby => h !== null)
    : [];
  const drafts: AppState['drafts'] = {};
  if (isObj(raw.drafts)) {
    for (const [hobbyId, choices] of Object.entries(raw.drafts)) {
      if (!isObj(choices)) continue;
      const map: Record<string, 'borrow' | 'rent' | 'used' | 'new' | 'skip'> = {};
      for (const [k, v] of Object.entries(choices)) {
        if (v === 'borrow' || v === 'rent' || v === 'used' || v === 'new' || v === 'skip') map[k] = v;
      }
      drafts[hobbyId] = map;
    }
  }
  let quiz: AppState['quiz'] = null;
  if (isObj(raw.quiz)) {
    quiz = {};
    for (const [k, v] of Object.entries(raw.quiz)) if (typeof v === 'string') quiz[k] = v;
  }
  return {
    v: 1,
    settings: parseSettings(raw.settings, base.settings),
    saved: Array.isArray(raw.saved) ? raw.saved.filter((s): s is string => typeof s === 'string') : [],
    drafts,
    trials,
    hobbies,
    quiz,
  };
}


function daysDone(t: Trial): number {
  return Object.values(t.days).filter((d) => d.done).length;
}

/**
 * Combine two copies of the data without losing anything: the union of saved hobbies,
 * trials and tracked hobbies. Where both have the same item, the one with more progress wins;
 * on a tie, `primary` wins. Settings come from `primary`.
 */
export function mergeStates(primary: AppState, other: AppState): AppState {
  const trials = new Map(primary.trials.map((t) => [t.id, t] as const));
  for (const t of other.trials) {
    const mine = trials.get(t.id);
    if (!mine || daysDone(t) > daysDone(mine) || (!mine.verdict && t.verdict)) trials.set(t.id, t);
  }
  const hobbies = new Map(primary.hobbies.map((h) => [h.hobbyId, h] as const));
  for (const h of other.hobbies) {
    const mine = hobbies.get(h.hobbyId);
    if (!mine || h.sessions.length + h.spend.length > mine.sessions.length + mine.spend.length) hobbies.set(h.hobbyId, h);
  }
  return {
    v: 1,
    settings: primary.settings,
    saved: [...new Set([...primary.saved, ...other.saved])],
    drafts: { ...other.drafts, ...primary.drafts },
    trials: [...trials.values()],
    hobbies: [...hobbies.values()],
    quiz: primary.quiz ?? other.quiz,
  };
}
