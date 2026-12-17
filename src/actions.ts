import type { Acquire, AdoptedHobby, AppState, DayEntry, Decision, Settings, Trial } from './types';
import { getHobby } from './data/hobbies';
import { addDays, todayISO } from './lib/dates';
import { completeChoices, summarise } from './lib/kit';
import { defaultState, newId, parseState, store } from './store';

export function findTrial(id: string): Trial | undefined {
  return store.get().trials.find((t) => t.id === id);
}

export function findAdopted(hobbyId: string): AdoptedHobby | undefined {
  return store.get().hobbies.find((h) => h.hobbyId === hobbyId);
}

export function activeTrialFor(hobbyId: string): Trial | undefined {
  return store.get().trials.find((t) => t.hobbyId === hobbyId && t.status === 'active');
}

export function toggleSaved(hobbyId: string): void {
  store.update((s) => {
    s.saved = s.saved.includes(hobbyId) ? s.saved.filter((id) => id !== hobbyId) : [...s.saved, hobbyId];
  });
}

export function setDraftChoice(hobbyId: string, itemId: string, how: Acquire): void {
  const hobby = getHobby(hobbyId);
  if (!hobby) return;
  store.update((s) => {
    const current = completeChoices(hobby, s.drafts[hobbyId]);
    current[itemId] = how;
    s.drafts[hobbyId] = current;
  });
}

export function setTrialGear(trialId: string, itemId: string, how: Acquire): void {
  store.update((s) => {
    const trial = s.trials.find((t) => t.id === trialId);
    if (trial) trial.gear[itemId] = how;
  });
}

/** Start a trial from the kit plan on the hobby page. Returns the trial id. */
export function startTrial(hobbyId: string): string | null {
  const hobby = getHobby(hobbyId);
  if (!hobby) return null;
  const existing = activeTrialFor(hobbyId);
  if (existing) return existing.id;
  const id = newId();
  store.update((s) => {
    s.trials.unshift({
      id,
      hobbyId,
      startedAt: todayISO(),
      length: 7,
      gear: completeChoices(hobby, s.drafts[hobbyId]),
      days: {},
      status: 'active',
    });
  });
  return id;
}

export function setStartDate(trialId: string, date: string): void {
  store.update((s) => {
    const trial = s.trials.find((t) => t.id === trialId);
    if (trial && /^\d{4}-\d{2}-\d{2}$/.test(date)) trial.startedAt = date;
  });
}

function emptyDay(): DayEntry {
  return { done: false, minutes: 0, enjoyment: 0, note: '', completedAt: null };
}

/** Save notes or ratings for a day without redrawing the page. */
export function patchDay(trialId: string, day: number, patch: Partial<DayEntry>, silent = true): void {
  store.update(
    (s) => {
      const trial = s.trials.find((t) => t.id === trialId);
      if (!trial) return;
      trial.days[String(day)] = { ...(trial.days[String(day)] ?? emptyDay()), ...patch };
    },
    { silent },
  );
}

export function completeDay(trialId: string, day: number, minutes: number, enjoyment: number, note: string): void {
  patchDay(trialId, day, { done: true, minutes, enjoyment, note, completedAt: todayISO() }, false);
}

export function reopenDay(trialId: string, day: number): void {
  patchDay(trialId, day, { done: false, completedAt: null }, false);
}

export function extendTrial(trialId: string): void {
  store.update((s) => {
    const trial = s.trials.find((t) => t.id === trialId);
    if (trial) {
      trial.length = 14;
      trial.status = 'active';
    }
  });
}

/** Turn a finished trial into a hobby the person tracks from now on. */
function adopt(s: AppState, trial: Trial): void {
  const hobby = getHobby(trial.hobbyId);
  if (!hobby || s.hobbies.some((h) => h.hobbyId === trial.hobbyId)) return;
  const adopted: AdoptedHobby = {
    hobbyId: trial.hobbyId,
    since: todayISO(),
    trialId: trial.id,
    goal: '',
    sessions: [],
    spend: [],
  };
  for (const [key, day] of Object.entries(trial.days)) {
    if (!day.done) continue;
    adopted.sessions.push({
      id: newId(),
      date: day.completedAt ?? addDays(trial.startedAt, Number(key) - 1),
      minutes: day.minutes,
      enjoyment: day.enjoyment,
      note: day.note,
    });
  }
  const kit = summarise(hobby, trial.gear, trial.length / 7);
  for (const row of kit.items) {
    if (row.cost <= 0) continue;
    adopted.spend.push({
      id: newId(),
      date: trial.startedAt,
      label: row.item.name,
      amountUsd: row.cost,
      kind: row.how,
    });
  }
  s.hobbies.push(adopted);
}

export function decide(trialId: string, decision: Decision, answers: { lookForward: number; flow: number; again: number }): void {
  store.update((s) => {
    const trial = s.trials.find((t) => t.id === trialId);
    if (!trial) return;
    trial.verdict = { decision, ...answers, decidedAt: todayISO() };
    if (decision === 'keep') {
      trial.status = 'done';
      adopt(s, trial);
    } else if (decision === 'extend') {
      trial.length = 14;
      trial.status = 'active';
    } else if (decision === 'park') {
      trial.status = 'done';
    } else {
      trial.status = 'dropped';
    }
  });
}

export function deleteTrial(trialId: string): void {
  store.update((s) => {
    s.trials = s.trials.filter((t) => t.id !== trialId);
  });
}

export function logSession(hobbyId: string, date: string, minutes: number, enjoyment: number, note: string): void {
  store.update((s) => {
    const adopted = s.hobbies.find((h) => h.hobbyId === hobbyId);
    adopted?.sessions.push({ id: newId(), date, minutes, enjoyment, note });
  });
}

export function deleteSession(hobbyId: string, sessionId: string): void {
  store.update((s) => {
    const adopted = s.hobbies.find((h) => h.hobbyId === hobbyId);
    if (adopted) adopted.sessions = adopted.sessions.filter((x) => x.id !== sessionId);
  });
}

export function addSpend(hobbyId: string, date: string, label: string, amountUsd: number, kind: Acquire | 'class' | 'supplies'): void {
  store.update((s) => {
    const adopted = s.hobbies.find((h) => h.hobbyId === hobbyId);
    adopted?.spend.push({ id: newId(), date, label, amountUsd, kind });
  });
}

export function deleteSpend(hobbyId: string, spendId: string): void {
  store.update((s) => {
    const adopted = s.hobbies.find((h) => h.hobbyId === hobbyId);
    if (adopted) adopted.spend = adopted.spend.filter((x) => x.id !== spendId);
  });
}

export function setGoal(hobbyId: string, goal: string): void {
  store.update(
    (s) => {
      const adopted = s.hobbies.find((h) => h.hobbyId === hobbyId);
      if (adopted) adopted.goal = goal;
    },
    { silent: true },
  );
}

export function retireHobby(hobbyId: string): void {
  store.update((s) => {
    s.hobbies = s.hobbies.filter((h) => h.hobbyId !== hobbyId);
  });
}

export function updateSettings(patch: Partial<Settings>): void {
  store.update((s) => {
    s.settings = { ...s.settings, ...patch };
  });
}

export function setQuiz(answers: Record<string, string> | null): void {
  store.update((s) => {
    s.quiz = answers;
  });
}

export function exportJSON(): string {
  return JSON.stringify(store.get(), null, 2);
}

/** Replace everything with an exported file. Returns an error message, or null on success. */
export function importJSON(text: string): string | null {
  try {
    const parsed = parseState(JSON.parse(text));
    if (!parsed) return 'That file is not a Sampler export.';
    store.replace(parsed);
    return null;
  } catch {
    return 'That file could not be read as JSON.';
  }
}

export function resetAll(): void {
  store.replace(defaultState());
}
