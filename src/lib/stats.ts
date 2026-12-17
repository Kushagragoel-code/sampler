import type { AdoptedHobby, DayEntry, Session, SpendEntry, Trial } from '../types';
import { addDays, diffDays, formatMonth, parseISO, toISO, weekStart } from './dates';

export function totalMinutes(sessions: readonly Session[]): number {
  return sessions.reduce((sum, s) => sum + s.minutes, 0);
}

export function totalSpendUsd(spend: readonly SpendEntry[]): number {
  return spend.reduce((sum, s) => sum + s.amountUsd, 0);
}

/** Money per hour spent on the hobby. Null until there is an hour to divide by. */
export function costPerHour(spendUsd: number, minutes: number): number | null {
  if (minutes < 30) return null;
  return spendUsd / (minutes / 60);
}

/**
 * Consecutive calendar weeks (Monday to Sunday) with at least one session,
 * counting back from the current week. An empty current week does not break
 * a streak that was alive last week.
 */
export function weekStreak(sessions: readonly Session[], today: string): number {
  const active = new Set(sessions.map((s) => weekStart(s.date)));
  let cursor = weekStart(today);
  if (!active.has(cursor)) cursor = addDays(cursor, -7);
  let streak = 0;
  while (active.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -7);
  }
  return streak;
}

export interface HeatCell {
  date: string;
  minutes: number;
  future: boolean;
}

/** `weeks` columns of seven days, oldest week first, Monday at the top. */
export function heatmap(sessions: readonly Session[], today: string, weeks = 14): HeatCell[][] {
  const byDay = new Map<string, number>();
  for (const s of sessions) byDay.set(s.date, (byDay.get(s.date) ?? 0) + s.minutes);
  const firstWeek = addDays(weekStart(today), -7 * (weeks - 1));
  const columns: HeatCell[][] = [];
  for (let w = 0; w < weeks; w += 1) {
    const column: HeatCell[] = [];
    for (let d = 0; d < 7; d += 1) {
      const date = addDays(firstWeek, w * 7 + d);
      column.push({ date, minutes: byDay.get(date) ?? 0, future: diffDays(today, date) > 0 });
    }
    columns.push(column);
  }
  return columns;
}

export interface MonthBar {
  key: string;
  label: string;
  hours: number;
}

export function monthlyHours(sessions: readonly Session[], today: string, months = 6): MonthBar[] {
  const now = parseISO(today);
  const bars: MonthBar[] = [];
  for (let i = months - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = toISO(d).slice(0, 7);
    const minutes = sessions.filter((s) => s.date.startsWith(key)).reduce((sum, s) => sum + s.minutes, 0);
    bars.push({ key, label: formatMonth(toISO(d)), hours: minutes / 60 });
  }
  return bars;
}

export interface Milestone {
  label: string;
  reached: boolean;
  progress: string;
}

export function milestones(adopted: AdoptedHobby): Milestone[] {
  const count = adopted.sessions.length;
  const hours = totalMinutes(adopted.sessions) / 60;
  const list: { label: string; reached: boolean; progress: string }[] = [
    { label: 'First session logged', reached: count >= 1, progress: `${Math.min(count, 1)} of 1` },
    { label: 'Ten sessions', reached: count >= 10, progress: `${Math.min(count, 10)} of 10` },
    { label: 'Ten hours in', reached: hours >= 10, progress: `${Math.min(hours, 10).toFixed(1)} of 10 h` },
    { label: 'Twenty-five sessions', reached: count >= 25, progress: `${Math.min(count, 25)} of 25` },
    { label: 'Fifty hours in', reached: hours >= 50, progress: `${Math.min(hours, 50).toFixed(1)} of 50 h` },
  ];
  return list;
}

export function trialDays(trial: Trial): [number, DayEntry][] {
  return Object.entries(trial.days)
    .map(([k, v]) => [Number(k), v] as [number, DayEntry])
    .sort((a, b) => a[0] - b[0]);
}

export interface TrialStats {
  doneDays: number;
  minutes: number;
  /** Mean enjoyment across completed days, or null when none are done. */
  enjoyment: number | null;
  /** Enjoyment of each completed day in day order. */
  series: number[];
}

export function trialStats(trial: Trial): TrialStats {
  const done = trialDays(trial).filter(([, e]) => e.done);
  const minutes = done.reduce((sum, [, e]) => sum + e.minutes, 0);
  const ratings = done.map(([, e]) => e.enjoyment).filter((n) => n > 0);
  const enjoyment = ratings.length === 0 ? null : ratings.reduce((a, b) => a + b, 0) / ratings.length;
  return { doneDays: done.length, minutes, enjoyment, series: ratings };
}

/** Day number (1-based) that today falls on, clamped to the trial length. */
export function currentDay(trial: Trial, today: string): number {
  const elapsed = diffDays(trial.startedAt, today) + 1;
  return Math.max(1, Math.min(trial.length, elapsed));
}
