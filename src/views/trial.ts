import type { DayEntry, Hobby, PlanDay, Trial } from '../types';
import { h } from '../lib/dom';
import { hobbyBadge } from '../art';
import { icon } from '../lib/icons';
import { getHobby } from '../data/hobbies';
import { addDays, diffDays, formatDay, formatMinutes, todayISO } from '../lib/dates';
import { downloadText } from '../lib/download';
import { buildICS } from '../lib/ics';
import { DECISION_PAST } from '../lib/verdict';
import { currentDay, trialStats } from '../lib/stats';
import { go, href } from '../router';
import { store } from '../store';
import { completeDay, deleteTrial, extendTrial, findTrial, patchDay, reopenDay, setStartDate, setTrialGear } from '../actions';
import { ACQUIRE_LABEL } from '../lib/kit';
import { coachPanel } from './ai';
import { button, emptyState, gearThumb, linkButton, ratingInput, sparkline, toast, toneClass } from '../ui';
import { gearPlanner, kitSummaryPanel } from './planner';

interface TimerState {
  running: boolean;
  startedAt: number;
  accumulated: number;
}

const timers = new Map<string, TimerState>();

function elapsedMs(t: TimerState): number {
  return t.accumulated + (t.running ? Date.now() - t.startedAt : 0);
}

function clock(ms: number): string {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** A count-up timer that survives the page redrawing around it. */
function timerWidget(key: string, plannedMinutes: number, onStop: (minutes: number) => void): HTMLElement {
  const state = timers.get(key) ?? { running: false, startedAt: 0, accumulated: 0 };
  timers.set(key, state);

  const readout = h('span', { class: 'timer-readout num', attrs: { role: 'timer', 'aria-label': 'Session timer' } }, clock(elapsedMs(state)));
  const toggle = h('button', { class: 'btn btn-ghost', set: { type: 'button' } });
  const reset = h('button', { class: 'btn btn-quiet', set: { type: 'button' } }, 'Reset');

  const paintToggle = (): void => {
    toggle.replaceChildren(icon(state.running ? 'pause' : 'play', 16, !state.running), state.running ? 'Pause' : state.accumulated > 0 ? 'Resume' : 'Start timer');
  };
  paintToggle();

  toggle.addEventListener('click', () => {
    if (state.running) {
      state.accumulated += Date.now() - state.startedAt;
      state.running = false;
      onStop(Math.max(1, Math.round(state.accumulated / 60000)));
    } else {
      state.running = true;
      state.startedAt = Date.now();
    }
    readout.textContent = clock(elapsedMs(state));
    paintToggle();
  });
  reset.addEventListener('click', () => {
    state.running = false;
    state.accumulated = 0;
    readout.textContent = clock(0);
    paintToggle();
  });

  const tick = window.setInterval(() => {
    if (!readout.isConnected) {
      window.clearInterval(tick);
      return;
    }
    readout.textContent = clock(elapsedMs(state));
  }, 500);

  return h(
    'div',
    { class: 'timer' },
    readout,
    h('span', { class: 'muted small' }, `Aim for about ${plannedMinutes} min`),
    h('div', { class: 'btn-row' }, toggle, reset),
  );
}

function emptyEntry(): DayEntry {
  return { done: false, minutes: 0, enjoyment: 0, note: '', completedAt: null };
}

function dayStrip(trial: Trial, selected: number, today: number): HTMLElement {
  const items: HTMLElement[] = [];
  for (let d = 1; d <= trial.length; d += 1) {
    const entry = trial.days[String(d)];
    const done = entry?.done === true;
    const classes = ['day-pill'];
    if (done) classes.push('done');
    if (d === selected) classes.push('selected');
    if (d === today) classes.push('today');
    items.push(
      h(
        'a',
        {
          class: classes.join(' '),
          set: { href: href(`/trial/${trial.id}?day=${d}`) },
          attrs: { 'aria-label': `Day ${d}${done ? ', done' : ''}${d === today ? ', today' : ''}`, ...(d === selected ? { 'aria-current': 'step' } : {}) },
        },
        done ? icon('check', 16) : String(d),
        h('span', { class: 'day-pill-label' }, d === today ? 'Today' : `Day ${d}`),
      ),
    );
  }
  return h('nav', { class: 'day-strip', attrs: { 'aria-label': 'Days of your trial' } }, items);
}

function planFor(hobby: Hobby, trial: Trial, day: number): { plan: PlanDay; open: boolean; revisit: number } {
  if (day <= 7) {
    const plan = hobby.plan[day - 1] ?? hobby.plan[0];
    if (!plan) throw new Error('Hobby has no plan');
    return { plan, open: false, revisit: day };
  }
  const entry = trial.days[String(day)];
  const revisit = entry?.revisit ?? 1;
  const base = hobby.plan[revisit - 1] ?? hobby.plan[0];
  if (!base) throw new Error('Hobby has no plan');
  return { plan: { ...base, title: `Open practice: ${base.title}` }, open: true, revisit };
}

function stepLabel(n: number, text: string): HTMLElement {
  return h('p', { class: 'step-label' }, h('span', { class: 'step-dot' }, String(n)), text);
}

/** The gear this trial uses, as a row of small drawings, so it is clear what to set out before starting. */
function haveReady(trial: Trial, hobby: Hobby): HTMLElement | null {
  const items = hobby.gear.filter((g) => g.essential && (trial.gear[g.id] ?? 'skip') !== 'skip');
  if (items.length === 0) return null;
  return h(
    'div',
    { class: 'ready' },
    h('p', { class: 'ready-title' }, 'Have ready'),
    h(
      'ul',
      { class: 'ready-list' },
      items.map((g) => {
        const how = trial.gear[g.id] ?? 'skip';
        return h('li', null, gearThumb(hobby.id, g.id, g.name, 'sm'), h('span', null, h('span', { class: 'ready-name' }, g.name), h('span', { class: 'ready-how' }, ACQUIRE_LABEL[how])));
      }),
    ),
  );
}

function dayCard(trial: Trial, hobby: Hobby, day: number): HTMLElement {
  const { plan, open, revisit } = planFor(hobby, trial, day);
  const entry = trial.days[String(day)] ?? emptyEntry();
  const key = `${trial.id}:${day}`;
  const date = addDays(trial.startedAt, day - 1);

  const header = h(
    'div',
    { class: 'day-head' },
    h('p', { class: 'kicker' }, `Day ${day} · ${formatDay(date)}`),
    h('h2', { class: 'display-sm' }, plan.title),
  );

  const revisitPicker = open
    ? h(
        'div',
        { class: 'field' },
        h('label', { set: { htmlFor: `revisit-${day}` } }, 'Which day do you want to repeat?'),
        h(
          'select',
          {
            class: 'select',
            set: { id: `revisit-${day}` },
            on: { change: (e) => patchDay(trial.id, day, { revisit: Number((e.target as HTMLSelectElement).value) }, false) },
          },
          hobby.plan.map((p, i) => h('option', { set: { value: String(i + 1), selected: revisit === i + 1 } }, `Day ${i + 1}: ${p.title}`)),
        ),
        h('p', { class: 'muted small' }, 'Repeat the day you enjoyed most, or the one that felt hardest. Both teach you something.'),
      )
    : null;

  const brief = h(
    'div',
    { class: 'day-brief' },
    stepLabel(1, 'What to do'),
    h('p', { class: 'day-task' }, plan.task),
    h('p', { class: 'plan-tip' }, h('strong', null, 'Tip. '), plan.tip),
    haveReady(trial, hobby),
  );

  if (entry.done) {
    return h(
      'section',
      { class: 'panel day-card' },
      header,
      revisitPicker,
      brief,
      h(
        'div',
        { class: 'done-box' },
        h('span', { class: 'badge' }, 'Done'),
        h('p', null, `You spent ${formatMinutes(entry.minutes)} and rated it ${entry.enjoyment} out of 5.`),
        entry.note ? h('blockquote', { class: 'note-quote' }, entry.note) : null,
        h('div', { class: 'btn-row' }, button('Edit this day', () => reopenDay(trial.id, day), 'ghost')),
      ),
    );
  }

  const minutesInput = h('input', {
    class: 'input',
    set: { type: 'number', id: `minutes-${day}`, min: '1', max: '600', value: entry.minutes > 0 ? String(entry.minutes) : '' , placeholder: String(plan.minutes) },
    on: { input: (e) => patchDay(trial.id, day, { minutes: Number((e.target as HTMLInputElement).value) || 0 }) },
  });

  const note = h('textarea', {
    class: 'textarea',
    set: { id: `note-${day}`, value: entry.note, placeholder: 'What did you notice? What was hard? What surprised you?' },
    on: { input: (e) => patchDay(trial.id, day, { note: (e.target as HTMLTextAreaElement).value }) },
  });

  const finish = (): void => {
    const rating = (trial.days[String(day)] ?? emptyEntry()).enjoyment;
    if (rating < 1) {
      toast('Give the day a rating first, from 1 to 5.');
      return;
    }
    const minutes = Number(minutesInput.value) || plan.minutes;
    completeDay(trial.id, day, minutes, rating, note.value);
    timers.delete(key);
    toast(`Day ${day} done.`);
    const nextDay = nextOpenDay(findTrial(trial.id) ?? trial, day);
    if (nextDay !== null) go(`/trial/${trial.id}?day=${nextDay}`);
  };

  return h(
    'section',
    { class: 'panel day-card' },
    header,
    revisitPicker,
    brief,
    stepLabel(2, 'Do it'),
    timerWidget(key, plan.minutes, (m) => {
      minutesInput.value = String(m);
      patchDay(trial.id, day, { minutes: m });
    }),
    stepLabel(3, 'Log how it went'),
    h(
      'form',
      {
        class: 'day-form',
        attrs: { novalidate: '' },
        on: {
          submit: (e) => {
            e.preventDefault();
            finish();
          },
        },
      },
      h('div', { class: 'field' }, h('label', { set: { htmlFor: `minutes-${day}` } }, 'Minutes you spent'), minutesInput),
      h(
        'div',
        { class: 'field' },
        h('span', { class: 'field-label', attrs: { id: `rate-label-${day}` } }, 'How did it feel?'),
        ratingInput(entry.enjoyment, (n) => patchDay(trial.id, day, { enjoyment: n }), ['Dreaded it', 'Lost track of time'], 'How did it feel, from 1 to 5'),
      ),
      h('div', { class: 'field' }, h('label', { set: { htmlFor: `note-${day}` } }, 'A line for your future self'), note),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn btn-primary', set: { type: 'submit' } }, icon('check', 16), `Mark day ${day} done`)),
    ),
  );
}

let kitOpen = false;

/** The collapsible kit editor. It remembers whether it was open across redraws. */
function kitDetails(trial: Trial, hobby: Hobby): HTMLElement {
  const details = h(
    'details',
    { class: 'panel details' },
    h('summary', null, 'Change your kit'),
    gearPlanner({ hobby, choices: trial.gear, onPick: (itemId, how) => setTrialGear(trial.id, itemId, how) }),
  );
  details.open = kitOpen;
  details.addEventListener('toggle', () => {
    kitOpen = details.open;
  });
  return details;
}

function nextOpenDay(trial: Trial, after: number): number | null {
  for (let d = after + 1; d <= trial.length; d += 1) if (!trial.days[String(d)]?.done) return d;
  for (let d = 1; d <= trial.length; d += 1) if (!trial.days[String(d)]?.done) return d;
  return null;
}

function firstOpenDay(trial: Trial, today: number): number {
  for (let d = 1; d <= trial.length; d += 1) {
    if (!trial.days[String(d)]?.done && d <= Math.max(1, today)) return d;
  }
  for (let d = 1; d <= trial.length; d += 1) if (!trial.days[String(d)]?.done) return d;
  return trial.length;
}

export function trialView(id: string, query: URLSearchParams): HTMLElement {
  const trial = findTrial(id);
  const hobby = trial ? getHobby(trial.hobbyId) : undefined;
  if (!trial || !hobby) {
    return h('div', { class: 'container' }, h('div', { class: 'page-head' }, emptyState('We could not find that trial', 'It may have been deleted.', linkButton('/trials', 'See your trials', 'primary'))));
  }

  const today = todayISO();
  const rawToday = diffDays(trial.startedAt, today) + 1;
  const stats = trialStats(trial);
  const requested = Number(query.get('day'));
  const selected = Number.isInteger(requested) && requested >= 1 && requested <= trial.length ? requested : firstOpenDay(trial, rawToday);
  const ready = stats.doneDays >= 5 || (stats.doneDays >= 1 && rawToday > trial.length);

  const banner =
    trial.status !== 'active'
      ? h(
          'div',
          { class: 'banner' },
          h('strong', null, trial.verdict ? `${DECISION_PAST[trial.verdict.decision]}.` : 'This trial has ended.'),
          ' ',
          trial.verdict?.decision === 'keep' ? h('a', { set: { href: href(`/log/${hobby.id}`) } }, 'Open your tracker.') : h('a', { set: { href: href(`/hobby/${hobby.id}`) } }, 'Back to the hobby.'),
        )
      : null;

  const startInput = h('input', {
    class: 'input',
    set: { type: 'date', id: 'start-date', value: trial.startedAt },
    on: { change: (e) => setStartDate(trial.id, (e.target as HTMLInputElement).value) },
  });

  const aside = h(
    'aside',
    { class: 'aside sticky-stack', attrs: { 'aria-label': 'Trial summary' } },
    h(
      'div',
      { class: 'panel' },
      h('p', { class: 'kicker small' }, 'So far'),
      h(
        'dl',
        { class: 'mini-facts' },
        h('div', null, h('dt', null, 'Days done'), h('dd', { class: 'num' }, `${stats.doneDays} of ${trial.length}`)),
        h('div', null, h('dt', null, 'Time'), h('dd', { class: 'num' }, formatMinutes(stats.minutes))),
        h('div', null, h('dt', null, 'Enjoyment'), h('dd', { class: 'num' }, stats.enjoyment === null ? 'No ratings yet' : `${stats.enjoyment.toFixed(1)} / 5`)),
      ),
      sparkline(stats.series),
      h('hr', { class: 'rule' }),
      ready
        ? linkButton(`/verdict/${trial.id}`, 'Ready for your verdict', 'primary', true)
        : h('p', { class: 'muted small' }, 'Your verdict unlocks after five finished days, or at the end of the week. ', h('a', { set: { href: href(`/verdict/${trial.id}`) } }, 'Decide early.')),
    ),
    h('div', { class: 'panel' }, kitSummaryPanel(hobby, trial.gear, trial.length / 7)),
    kitDetails(trial, hobby),
    h(
      'div',
      { class: 'panel' },
      h('div', { class: 'field' }, h('label', { set: { htmlFor: 'start-date' } }, 'Trial started'), startInput),
      h(
        'div',
        { class: 'btn-row stack' },
        button(
          'Add the week to my calendar',
          () => {
            const fresh = findTrial(trial.id);
            if (!fresh) return;
            downloadText(`${hobby.id}-week.ics`, buildICS(hobby, fresh, store.get().settings.reminderTime), 'text/calendar');
            toast('Calendar file downloaded. Open it to add seven reminders.');
          },
          'ghost',
          { icon: icon('calendar', 16) },
        ),
        trial.length === 7 && trial.status === 'active' ? button('Add a second week', () => extendTrial(trial.id), 'quiet') : null,
        button(
          'Delete this trial',
          () => {
            if (window.confirm('Delete this trial and everything you logged in it? This cannot be undone.')) {
              deleteTrial(trial.id);
              go('/trials');
            }
          },
          'quiet',
        ),
      ),
    ),
  );

  return h(
    'div',
    { class: 'container' },
    h(
      'header',
      { class: `trial-head ${toneClass(hobby)}` },
      h('a', { class: 'back', set: { href: href('/trials') } }, icon('back', 16), 'All trials'),
      h(
        'div',
        { class: 'trial-title' },
        h('div', { class: 'trial-thumb' }, hobbyBadge(hobby)),
        h(
          'div',
          null,
          h('p', { class: 'kicker' }, rawToday < 1 ? `Starts ${formatDay(trial.startedAt)}` : `Day ${currentDay(trial, today)} of ${trial.length}`),
          h('h1', { class: 'display display-md' }, `${hobby.name}, week ${trial.length === 14 ? '1 and 2' : 'one'}`),
        ),
      ),
      banner,
      dayStrip(trial, selected, rawToday >= 1 && rawToday <= trial.length ? rawToday : 0),
    ),
    h('div', { class: 'trial-layout' }, h('div', { class: 'trial-main' }, dayCard(trial, hobby, selected), coachPanel(trial, hobby, selected)), aside),
  );
}
