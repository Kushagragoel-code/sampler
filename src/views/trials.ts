import type { Category, Trial } from '../types';
import { h } from '../lib/dom';
import { hobbyBadge } from '../art';
import { getHobby } from '../data/hobbies';
import { formatDay, formatMinutes, todayISO } from '../lib/dates';
import { summarise } from '../lib/kit';
import { currentDay, trialStats } from '../lib/stats';
import { DECISION_PAST } from '../lib/verdict';
import { href } from '../router';
import { store } from '../store';
import { emptyState, toneClass, linkButton, money, pageHeading, sectionHeading } from '../ui';

function trialCard(trial: Trial): HTMLElement | null {
  const hobby = getHobby(trial.hobbyId);
  if (!hobby) return null;
  const stats = trialStats(trial);
  const today = todayISO();
  const active = trial.status === 'active';
  const status = active
    ? `Day ${currentDay(trial, today)} of ${trial.length}`
    : trial.verdict
      ? `${DECISION_PAST[trial.verdict.decision]} · ${formatDay(trial.verdict.decidedAt, true)}`
      : 'Ended';
  return h(
    'a',
    { class: `trial-card card ${toneClass(hobby)}`, set: { href: href(`/trial/${trial.id}`) } },
    h('div', { class: 'trial-card-art' }, hobbyBadge(hobby)),
    h(
      'div',
      { class: 'trial-card-body' },
      h('p', { class: 'kicker small' }, active ? 'In progress' : 'Finished'),
      h('h3', null, hobby.name),
      h('p', { class: 'muted small' }, `${status} · started ${formatDay(trial.startedAt)}`),
      h(
        'p',
        { class: 'card-meta' },
        h('span', null, `${stats.doneDays} of ${trial.length} days`),
        h('span', { class: 'dot-sep', attrs: { 'aria-hidden': 'true' } }, '·'),
        h('span', null, formatMinutes(stats.minutes)),
        h('span', { class: 'dot-sep', attrs: { 'aria-hidden': 'true' } }, '·'),
        h('span', null, stats.enjoyment === null ? 'Not rated' : `${stats.enjoyment.toFixed(1)} / 5`),
      ),
      active
        ? h('span', { class: 'progress', attrs: { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(trial.length), 'aria-valuenow': String(stats.doneDays), 'aria-label': 'Days completed' } }, h('span', { class: 'progress-fill', attrs: { style: `width:${(stats.doneDays / trial.length) * 100}%` } }))
        : null,
    ),
  );
}

function tasteProfile(trials: Trial[]): HTMLElement | null {
  const byCategory = new Map<Category, number[]>();
  const rated: { name: string; score: number }[] = [];
  for (const t of trials) {
    const hobby = getHobby(t.hobbyId);
    const stats = trialStats(t);
    if (!hobby || stats.enjoyment === null) continue;
    byCategory.set(hobby.category, [...(byCategory.get(hobby.category) ?? []), stats.enjoyment]);
    rated.push({ name: hobby.name, score: stats.enjoyment });
  }
  if (rated.length < 2) return null;
  const rows = [...byCategory.entries()]
    .map(([category, scores]) => ({ category, avg: scores.reduce((a, b) => a + b, 0) / scores.length, n: scores.length }))
    .sort((a, b) => b.avg - a.avg);
  const best = [...rated].sort((a, b) => b.score - a.score)[0];

  return h(
    'section',
    { class: 'container section' },
    sectionHeading('What your trials say about you', 'Your own ratings, grouped by the kind of hobby.'),
    h(
      'div',
      { class: 'panel taste' },
      best ? h('p', { class: 'taste-best' }, 'Your highest-rated trial so far: ', h('strong', null, best.name), ` (${best.score.toFixed(1)} out of 5).`) : null,
      h(
        'div',
        { class: 'bars' },
        rows.map((r) =>
          h(
            'div',
            { class: 'bar-row' },
            h('div', { class: 'bar-label' }, h('span', null, r.category), h('span', { class: 'num muted small' }, `${r.avg.toFixed(1)} / 5 across ${r.n} ${r.n === 1 ? 'trial' : 'trials'}`)),
            h('div', { class: 'bar-track' }, h('span', { class: 'bar-plan', attrs: { style: `width:${(r.avg / 5) * 100}%` } })),
          ),
        ),
      ),
    ),
  );
}

export function trialsView(): HTMLElement {
  const trials = store.get().trials;
  const active = trials.filter((t) => t.status === 'active');
  const finished = trials.filter((t) => t.status !== 'active');
  const spentTrying = trials.reduce((sum, t) => {
    const hobby = getHobby(t.hobbyId);
    return hobby ? sum + summarise(hobby, t.gear, t.length / 7).planned : sum;
  }, 0);

  if (trials.length === 0) {
    return h(
      'div',
      { class: 'container' },
      pageHeading('', 'No trials yet', 'A trial is one week of a hobby: a daily plan, a small kit, and a decision on day seven. Start one from Browse or the match quiz.'),
      emptyState('Pick something to try', 'Browse the hobbies or answer six questions and let Sampler suggest a place to start.', h('div', { class: 'btn-row' }, linkButton('/match', 'Find my match', 'primary', true), linkButton('/', 'Browse hobbies', 'ghost'))),
    );
  }

  return h(
    'div',
    null,
    h(
      'div',
      { class: 'container' },
      pageHeading(
        '',
        'Your trials',
        `${trials.length} ${trials.length === 1 ? 'trial' : 'trials'} so far. ${spentTrying > 0 ? `Planned kit spending across all of them: ${money(spentTrying)}.` : 'None of them needed any gear spending.'}`,
      ),
    ),
    active.length > 0
      ? h('section', { class: 'container section-tight' }, sectionHeading('In progress'), h('div', { class: 'grid grid-wide' }, active.map(trialCard)))
      : null,
    finished.length > 0
      ? h('section', { class: 'container section' }, sectionHeading('Finished'), h('div', { class: 'grid grid-wide' }, finished.map(trialCard)))
      : null,
    tasteProfile(trials),
  );
}
