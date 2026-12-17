import type { Category, Hobby } from '../types';
import { h, clear } from '../lib/dom';
import { hobbyArt, hobbyBadge } from '../art';
import { HOBBIES, getHobby } from '../data/hobbies';
import { cheapestKit, defaultChoices, summarise } from '../lib/kit';
import { currentDay } from '../lib/stats';
import { todayISO } from '../lib/dates';
import { href } from '../router';
import { store } from '../store';
import { icon } from '../lib/icons';
import { button, hobbyCard, linkButton, money, sectionHeading } from '../ui';

interface Filters {
  query: string;
  category: Category | 'All';
  budget: 'any' | 'u25' | 'u75';
  time: 'any' | 'u20' | 'u30';
  savedOnly: boolean;
}

const filters: Filters = { query: '', category: 'All', budget: 'any', time: 'any', savedOnly: false };

const CATEGORIES: Category[] = ['Creative', 'Craft', 'Movement', 'Mind', 'Kitchen', 'Outdoors'];

function matches(hobby: Hobby, saved: string[]): boolean {
  const q = filters.query.trim().toLowerCase();
  if (q && !`${hobby.name} ${hobby.tagline} ${hobby.category}`.toLowerCase().includes(q)) return false;
  if (filters.category !== 'All' && hobby.category !== filters.category) return false;
  const kit = cheapestKit(hobby);
  if (filters.budget === 'u25' && kit > 25) return false;
  if (filters.budget === 'u75' && kit > 75) return false;
  if (filters.time === 'u20' && hobby.minutesPerDay > 20) return false;
  if (filters.time === 'u30' && hobby.minutesPerDay > 30) return false;
  if (filters.savedOnly && !saved.includes(hobby.id)) return false;
  return true;
}

function hero(): HTMLElement {
  const sample = getHobby('guitar');
  const sum = sample ? summarise(sample, defaultChoices(sample)) : null;
  const days = [1, 2, 3, 4, 5, 6, 7];

  const stage = sample
    ? h(
        'div',
        { class: 'hero-stage' },
        h('div', { class: 'hero-scene' }, hobbyArt(sample, 'art')),
        h(
          'div',
          { class: 'hero-card' },
          h('p', { class: 'kicker small' }, 'A trial, at a glance'),
          h('p', { class: 'hero-card-title' }, sample.name),
          h(
            'ol',
            { class: 'mini-days', attrs: { 'aria-label': 'Seven days, three finished' } },
            days.map((d) => h('li', { class: d <= 3 ? 'done' : d === 4 ? 'today' : '' }, d <= 3 ? icon('check', 12) : String(d))),
          ),
          sum
            ? h('p', { class: 'hero-card-line' }, h('strong', { class: 'num' }, money(sum.planned)), ` for the week, not ${money(sum.baseline)} new`)
            : null,
        ),
        h('p', { class: 'hero-end' }, h('span', null, 'Day 7'), 'Keep, extend, park or drop'),
        h('p', { class: 'hero-sticker', attrs: { 'aria-hidden': 'true' } }, 'Free · no sign-up'),
      )
    : null;

  return h(
    'section',
    { class: 'hero container' },
    h(
      'div',
      { class: 'hero-copy' },
      h('h1', { class: 'display' }, 'Try a hobby for one week before you ', h('em', null, 'buy'), ' anything.'),
      h(
        'p',
        { class: 'lede' },
        'Pick a hobby and get a seven-day plan, a gear list that shows what to borrow, rent or buy used, and a simple keep-or-drop check on day seven.',
      ),
      h(
        'div',
        { class: 'btn-row' },
        linkButton('/match', 'Find my match', 'primary', true),
        button('Browse the hobbies', () => document.getElementById('browse')?.scrollIntoView({ behavior: 'smooth' }), 'ghost'),
      ),
      h('p', { class: 'hero-note muted small' }, `${HOBBIES.length} hobbies. Free, no account, and everything stays on this device.`),
    ),
    stage,
  );
}

function resume(): HTMLElement | null {
  const active = store.get().trials.filter((t) => t.status === 'active');
  if (active.length === 0) return null;
  const today = todayISO();
  return h(
    'section',
    { class: 'container section-tight' },
    sectionHeading('Pick up where you left off'),
    h(
      'div',
      { class: 'resume-row' },
      active.map((t) => {
        const hobby = getHobby(t.hobbyId);
        if (!hobby) return null;
        const done = Object.values(t.days).filter((d) => d.done).length;
        const day = currentDay(t, today);
        return h(
          'a',
          { class: 'resume-card', set: { href: href(`/trial/${t.id}`) } },
          h('div', { class: 'resume-art' }, hobbyBadge(hobby)),
          h(
            'div',
            { class: 'resume-text' },
            h('strong', null, hobby.name),
            h('span', { class: 'muted small' }, `Day ${day} of ${t.length} · ${done} done`),
            h('span', { class: 'progress', attrs: { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(t.length), 'aria-valuenow': String(done), 'aria-label': 'Days completed' } }, h('span', { class: 'progress-fill', attrs: { style: `width:${(done / t.length) * 100}%` } })),
          ),
        );
      }),
    ),
  );
}

function howItWorks(): HTMLElement {
  const steps: [string, string][] = [
    ['Pick a hobby', 'Browse twelve, or answer six questions and get three suggestions that fit your time and budget.'],
    ['Plan the kit', 'For each item, choose borrow, rent, buy used or buy new. The total updates as you choose.'],
    ['Do seven short days', 'One small task a day, 15 to 30 minutes. Start a timer, rate how it felt, write a line.'],
    ['Decide on day seven', 'See your own ratings and hours, answer three questions, then keep it, extend it, park it or drop it.'],
  ];
  return h(
    'section',
    { class: 'container section' },
    sectionHeading('How it works'),
    h(
      'ol',
      { class: 'steps' },
      steps.map(([title, body], i) =>
        h('li', { class: `step step-${i + 1}` }, h('span', { class: 'step-num' }, String(i + 1).padStart(2, '0')), h('h3', null, title), h('p', { class: 'muted' }, body)),
      ),
    ),
  );
}

function costCompare(): HTMLElement {
  const rows = HOBBIES.map((hobby) => {
    const sum = summarise(hobby, defaultChoices(hobby));
    return { hobby, newCost: sum.baseline, planned: sum.planned, saved: sum.baseline - sum.planned };
  })
    .filter((r) => r.saved > 0)
    .sort((a, b) => b.saved - a.saved)
    .slice(0, 5);
  const max = Math.max(...rows.map((r) => r.newCost), 1);

  return h(
    'section',
    { class: 'container section' },
    h(
      'div',
      { class: 'split' },
      h(
        'div',
        { class: 'split-copy' },
        h('p', { class: 'kicker' }, 'The cost of finding out'),
        h('h2', { class: 'section-title' }, 'A week should not cost what a year does.'),
        h('p', { class: 'muted' }, 'The usual route is to buy everything brand new on day one. A borrowed, rented or used kit tells you the same thing for a fraction of the price, and most used gear sells on again.'),
      ),
      h(
        'div',
        { class: 'bars panel' },
        rows.map((r) =>
          h(
            'div',
            { class: 'bar-row' },
            h('div', { class: 'bar-label' }, h('span', null, r.hobby.name), h('span', { class: 'num muted small' }, `${money(r.newCost)} new, ${money(r.planned)} with Sampler`)),
            h(
              'div',
              { class: 'bar-track' },
              h('span', { class: 'bar-new', attrs: { style: `width:${(r.newCost / max) * 100}%` } }),
              h('span', { class: 'bar-plan', attrs: { style: `width:${(r.planned / max) * 100}%` } }),
            ),
          ),
        ),
        h('p', { class: 'muted small' }, 'Essentials only, rough estimates. Grey bar: everything bought new. Blue bar: the cheapest sensible kit.'),
      ),
    ),
  );
}

function browse(): HTMLElement {
  const state = store.get();
  const grid = h('div', { class: 'grid', attrs: { id: 'hobby-grid' } });
  const count = h('p', { class: 'muted small', attrs: { 'aria-live': 'polite' } });

  const paint = (): void => {
    const saved = store.get().saved;
    const list = HOBBIES.filter((x) => matches(x, saved));
    clear(grid);
    if (list.length === 0) {
      grid.appendChild(h('div', { class: 'empty wide' }, h('h3', null, 'Nothing matches those filters'), h('p', { class: 'muted' }, 'Loosen the budget or time and something will appear.')));
    } else {
      for (const x of list) grid.appendChild(hobbyCard(x));
    }
    count.textContent = `Showing ${list.length} of ${HOBBIES.length}`;
  };

  const chipGroup = <T extends string>(label: string, options: [T, string][], current: () => T, set: (v: T) => void): HTMLElement => {
    const row = h('div', { class: 'filter-group' }, h('span', { class: 'field-label' }, label));
    const chips = h('div', { class: 'chip-row', attrs: { role: 'group', 'aria-label': label } });
    const paintChips = (): void => {
      clear(chips);
      for (const [value, text] of options) {
        chips.appendChild(
          h(
            'button',
            {
              class: 'chip',
              set: { type: 'button' },
              attrs: { 'aria-pressed': String(current() === value) },
              on: {
                click: () => {
                  set(value);
                  paintChips();
                  paint();
                },
              },
            },
            text,
          ),
        );
      }
    };
    paintChips();
    row.appendChild(chips);
    return row;
  };

  const search = h('input', {
    class: 'input',
    set: { type: 'search', placeholder: 'Search hobbies', value: filters.query },
    attrs: { 'aria-label': 'Search hobbies' },
    on: {
      input: (e) => {
        filters.query = (e.target as HTMLInputElement).value;
        paint();
      },
    },
  });

  const categoryOptions: ['All' | Category, string][] = [['All', 'All'], ...CATEGORIES.map((c): [Category, string] => [c, c])];

  const savedToggle = h(
    'button',
    {
      class: 'chip',
      set: { type: 'button' },
      attrs: { 'aria-pressed': String(filters.savedOnly) },
      on: {
        click: (e) => {
          filters.savedOnly = !filters.savedOnly;
          (e.currentTarget as HTMLButtonElement).setAttribute('aria-pressed', String(filters.savedOnly));
          paint();
        },
      },
    },
    `Saved only (${state.saved.length})`,
  );

  const bar = h(
    'div',
    { class: 'filters' },
    h('div', { class: 'filter-top' }, search, savedToggle),
    h(
      'div',
      { class: 'filter-groups' },
      chipGroup<'All' | Category>('Category', categoryOptions, () => filters.category, (v) => (filters.category = v)),
      chipGroup<Filters['budget']>('Week-one kit', [['any', 'Any'], ['u25', `Under ${money(25)}`], ['u75', `Under ${money(75)}`]], () => filters.budget, (v) => (filters.budget = v)),
      chipGroup<Filters['time']>('Time per day', [['any', 'Any'], ['u20', 'Up to 20 min'], ['u30', 'Up to 30 min']], () => filters.time, (v) => (filters.time = v)),
    ),
  );

  paint();
  return h(
    'section',
    { class: 'container section', attrs: { id: 'browse' } },
    sectionHeading('Pick something to try', 'Each hobby has a seven-day plan and a kit list. Week-one kit is the cheapest sensible setup, with borrowed and used gear where it makes sense.'),
    bar,
    count,
    grid,
  );
}

/** What Sampler stands for. The same five lines run along the top of the home page. */
const PRINCIPLES: [string, string][] = [
  ['Keep it simple', 'One small task a day, one gear list, one question on day seven. Nothing else to learn and nothing to set up.'],
  ['Quality is more than a nice-to-have', 'Cheap is not the goal. The kit lists point to gear that is good enough to judge the hobby fairly, because a bad guitar makes anyone quit.'],
  ['Make it personal', 'Your time, your budget, your ratings. The day-seven suggestion comes from your own notes, not from an average.'],
  ['Look beyond the bottom line', 'Money matters, but so does whether you looked forward to it. The verdict weighs enjoyment and time, not only price.'],
  ["Don't patronise", 'No pep talks and no guilt. Skip a day and the plan waits. Drop a hobby and that is a good result too: you found out cheaply.'],
];

/** A slow strip of the five principles. The second copy is hidden from screen readers. */
function marquee(): HTMLElement {
  const group = (hidden: boolean): HTMLElement =>
    h(
      'div',
      { class: 'marquee-group', attrs: hidden ? { 'aria-hidden': 'true' } : {} },
      PRINCIPLES.flatMap(([title]) => [h('span', null, title), h('i', { attrs: { 'aria-hidden': 'true' } })]),
    );
  return h('div', { class: 'marquee' }, h('div', { class: 'marquee-track' }, group(false), group(true)));
}

function principles(): HTMLElement {
  return h(
    'section',
    { class: 'container section', attrs: { id: 'principles' } },
    sectionHeading('What Sampler stands for', 'Five rules the whole thing is built on.'),
    h(
      'ol',
      { class: 'principles' },
      PRINCIPLES.map(([title, body], i) =>
        h('li', { class: 'principle' }, h('span', { class: 'principle-num' }, String(i + 1).padStart(2, '0')), h('h3', null, title), h('p', null, body)),
      ),
    ),
  );
}

export function homeView(): HTMLElement {
  return h('div', null, marquee(), hero(), resume(), howItWorks(), principles(), costCompare(), browse());
}
