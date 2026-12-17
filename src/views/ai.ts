/*
 * The three AI features. Each keeps its own state here, so answers survive the page redrawing.
 *  - Match from your own words (Find a match)
 *  - Ask the coach about today's task (trial day)
 *  - Read my week (day seven)
 */
import { account, redraw, setAiRemaining, staticHost } from '../account';
import { api } from '../api';
import { getHobby } from '../data/hobbies';
import { h } from '../lib/dom';
import { icon } from '../lib/icons';
import { href } from '../router';
import type { Decision, Hobby, Trial } from '../types';
import { hobbyCard } from '../ui';

/** Null when AI can be used; otherwise a short note on why not and what to do. */
function gate(what: string): HTMLElement | null {
  const a = account();
  if (!a.ready) return h('p', { class: 'muted small' }, 'Checking your account…');
  if (!a.online) return h('p', { class: 'muted small' }, staticHost ? `${what} needs the Sampler server, which this online version does not include. It runs when you start the full app from the project code.` : `${what} needs the Sampler server, which is not running.`);
  if (!a.ai.enabled) return h('p', { class: 'muted small' }, `${what} is switched off: the server has no Gemini key yet.`);
  if (!a.user) {
    return h('p', { class: 'ai-gate' }, h('a', { set: { href: href('/account') } }, 'Sign in'), ` (free) to use ${what.toLowerCase()}. Your data then saves to your account too.`);
  }
  if (a.ai.remaining <= 0) return h('p', { class: 'muted small' }, `You have used today’s ${a.ai.dailyLimit} AI answers. More tomorrow.`);
  return null;
}

function shell(title: string, lede: string, ...children: (Node | null)[]): HTMLElement {
  return h(
    'section',
    { class: 'panel ai-panel' },
    h('p', { class: 'ai-label' }, icon('spark', 16), 'AI'),
    h('h3', { class: 'ai-title' }, title),
    h('p', { class: 'muted small' }, lede),
    ...children,
  );
}

function errorLine(message: string | null): HTMLElement | null {
  return message ? h('p', { class: 'ai-error', attrs: { role: 'alert' } }, message) : null;
}

function remainingLine(): HTMLElement | null {
  const a = account();
  return a.user && a.ai.enabled ? h('p', { class: 'ai-meta' }, `${a.ai.remaining} of ${a.ai.dailyLimit} AI answers left today`) : null;
}

async function run<T extends { remaining: number }>(path: string, body: unknown, done: (res: T) => void, fail: (message: string) => void): Promise<void> {
  try {
    const res = await api<T>('POST', path, body);
    setAiRemaining(res.remaining);
    done(res);
  } catch (err) {
    fail(err instanceof Error ? err.message : 'Something went wrong.');
  }
  redraw();
}

/* ---------- 1. Match from your own words ---------- */

interface MatchResult {
  picks: { hobbyId: string; reason: string; firstStep: string }[];
  note: string;
  remaining: number;
}

const match = { text: '', busy: false, error: null as string | null, result: null as MatchResult | null };

export function matchAiPanel(): HTMLElement {
  const blocked = gate('Matching in your own words');
  const input = h('textarea', {
    class: 'textarea',
    set: {
      id: 'ai-match',
      value: match.text,
      maxLength: 800,
      placeholder: 'For example: I sit at a desk all day, I have about 20 minutes after dinner, I like making things with my hands but I hate mess, and I am on a tight budget.',
    },
    on: { input: (e) => (match.text = (e.target as HTMLTextAreaElement).value) },
  });

  const submit = (e: Event): void => {
    e.preventDefault();
    if (match.busy) return;
    if (match.text.trim().length < 10) {
      match.error = 'Write a sentence or two about yourself first.';
      redraw();
      return;
    }
    match.busy = true;
    match.error = null;
    redraw();
    void run<MatchResult>(
      '/ai/match',
      { text: match.text },
      (res) => {
        match.result = res;
        match.busy = false;
      },
      (msg) => {
        match.error = msg;
        match.busy = false;
      },
    );
  };

  const results = match.result
    ? h(
        'div',
        { class: 'ai-result' },
        h(
          'div',
          { class: 'grid' },
          match.result.picks.flatMap((p) => {
            const hobby = getHobby(p.hobbyId);
            if (!hobby) return [];
            const card = hobbyCard(hobby, p.reason);
            card.querySelector('.card-body')?.appendChild(h('p', { class: 'ai-step' }, h('strong', null, 'Day one: '), p.firstStep));
            return [card];
          }),
        ),
        match.result.note ? h('p', { class: 'ai-note' }, match.result.note) : null,
      )
    : null;

  return shell(
    'Or just tell us about yourself',
    'Describe your days, your time and what you enjoy, in your own words. Gemini picks three hobbies from the twelve and says why.',
    blocked ??
      h(
        'form',
        { class: 'ai-form', on: { submit } },
        h('label', { class: 'sr-only', set: { htmlFor: 'ai-match' } }, 'About you'),
        input,
        h(
          'div',
          { class: 'btn-row' },
          h('button', { class: 'btn btn-primary', set: { type: 'submit', disabled: match.busy } }, icon('spark', 16), match.busy ? 'Thinking…' : 'Find my hobbies'),
          remainingLine(),
        ),
        errorLine(match.error),
      ),
    results,
  );
}

/* ---------- 2. Ask the coach about today's task ---------- */

interface CoachAnswer {
  answer: string;
  tryThis: string;
  remaining: number;
}

const coach = new Map<string, { question: string; busy: boolean; error: string | null; thread: { q: string; a: CoachAnswer }[] }>();

function coachState(key: string): NonNullable<ReturnType<typeof coach.get>> {
  let s = coach.get(key);
  if (!s) {
    s = { question: '', busy: false, error: null, thread: [] };
    coach.set(key, s);
  }
  return s;
}

const SUGGESTIONS = ['I am stuck on this step', 'How do I make this easier?', 'I only have 10 minutes today'];

export function coachPanel(trial: Trial, hobby: Hobby, day: number): HTMLElement {
  const key = `${trial.id}:${day}`;
  const s = coachState(key);
  const blocked = gate('The coach');

  const ask = (question: string): void => {
    if (s.busy) return;
    const q = question.trim();
    if (q.length < 3) {
      s.error = 'Type a question first.';
      redraw();
      return;
    }
    s.busy = true;
    s.error = null;
    s.question = q;
    redraw();
    const past = Object.entries(trial.days)
      .filter(([, d]) => d.done)
      .map(([n, d]) => ({ day: Number(n), enjoyment: d.enjoyment, minutes: d.minutes, note: d.note.slice(0, 300) }));
    void run<CoachAnswer>(
      '/ai/coach',
      { hobbyId: hobby.id, day: Math.min(day, 14), question: q, past },
      (res) => {
        s.thread.push({ q, a: res });
        s.question = '';
        s.busy = false;
      },
      (msg) => {
        s.error = msg;
        s.busy = false;
      },
    );
  };

  const input = h('input', {
    class: 'input',
    set: { id: `coach-${key}`, value: s.question, maxLength: 500, placeholder: 'Ask anything about today’s task' },
    on: { input: (e) => (s.question = (e.target as HTMLInputElement).value) },
  });

  return shell(
    'Ask the coach',
    `Stuck, short on time, or unsure what “good” looks like? The coach knows today’s plan, your kit and your notes so far.`,
    ...s.thread.map((t) =>
      h(
        'div',
        { class: 'ai-turn' },
        h('p', { class: 'ai-q' }, t.q),
        h('p', { class: 'ai-a' }, t.a.answer),
        t.a.tryThis ? h('p', { class: 'ai-step' }, h('strong', null, 'Try this: '), t.a.tryThis) : null,
      ),
    ),
    blocked ??
      h(
        'form',
        {
          class: 'ai-form',
          on: {
            submit: (e) => {
              e.preventDefault();
              ask(s.question);
            },
          },
        },
        s.thread.length === 0
          ? h('div', { class: 'chip-row' }, SUGGESTIONS.map((q) => h('button', { class: 'chip', set: { type: 'button', disabled: s.busy }, on: { click: () => ask(q) } }, q)))
          : null,
        h('label', { class: 'sr-only', set: { htmlFor: `coach-${key}` } }, 'Your question'),
        h('div', { class: 'ai-ask' }, input, h('button', { class: 'btn btn-primary', set: { type: 'submit', disabled: s.busy } }, s.busy ? 'Thinking…' : 'Ask')),
        errorLine(s.error),
        remainingLine(),
      ),
  );
}

/* ---------- 3. Read my week ---------- */

interface Reflection {
  summary: string;
  pattern: string;
  suggestion: Decision;
  why: string;
  nextStep: string;
  remaining: number;
}

const reflections = new Map<string, { busy: boolean; error: string | null; result: Reflection | null }>();

const DECISION_WORD: Record<Decision, string> = { keep: 'Keep it', extend: 'Extend a week', park: 'Park it', drop: 'Drop it' };

export function reflectPanel(trial: Trial, hobby: Hobby): HTMLElement {
  let s = reflections.get(trial.id);
  if (!s) {
    s = { busy: false, error: null, result: null };
    reflections.set(trial.id, s);
  }
  const st = s;
  const blocked = gate('Reading your week');
  const anyDone = Object.values(trial.days).some((d) => d.done);

  const read = (): void => {
    if (st.busy) return;
    st.busy = true;
    st.error = null;
    redraw();
    const days = Object.entries(trial.days).map(([n, d]) => ({ day: Number(n), done: d.done, minutes: d.minutes, enjoyment: d.enjoyment, note: d.note.slice(0, 300) }));
    void run<Reflection>(
      '/ai/reflect',
      { hobbyId: hobby.id, days },
      (res) => {
        st.result = res;
        st.busy = false;
      },
      (msg) => {
        st.error = msg;
        st.busy = false;
      },
    );
  };

  const r = st.result;
  return shell(
    'Read my week',
    'Gemini reads your ratings and notes and reflects them back: what went well, a pattern you may have missed, and what it would do next. You still decide.',
    r
      ? h(
          'div',
          { class: 'ai-result' },
          h('p', { class: 'ai-a' }, r.summary),
          r.pattern ? h('p', { class: 'ai-step' }, h('strong', null, 'Pattern: '), r.pattern) : null,
          h('p', { class: 'ai-verdict' }, h('span', { class: `badge ai-${r.suggestion}` }, DECISION_WORD[r.suggestion]), r.why),
          r.nextStep ? h('p', { class: 'ai-step' }, h('strong', null, 'Next step: '), r.nextStep) : null,
        )
      : null,
    blocked ??
      (anyDone
        ? h(
            'div',
            { class: 'btn-row' },
            h('button', { class: 'btn btn-primary', set: { type: 'button', disabled: st.busy }, on: { click: read } }, icon('spark', 16), st.busy ? 'Reading…' : r ? 'Read it again' : 'Read my week'),
            remainingLine(),
          )
        : h('p', { class: 'muted small' }, 'Finish at least one day and this can read your week.')),
    errorLine(st.error),
  );
}
