import { h } from '../lib/dom';
import { hobbyArt } from '../art';
import { icon } from '../lib/icons';
import { getHobby } from '../data/hobbies';
import { completeChoices, summarise, waitItems } from '../lib/kit';
import { DECISION_PAST } from '../lib/verdict';
import { go, href } from '../router';
import { store } from '../store';
import { activeTrialFor, findAdopted, setDraftChoice, setTrialGear, startTrial, toggleSaved } from '../actions';
import { button, toneClass, difficultyLabel, emptyState, fact, linkButton, money, sectionHeading, settingLabel } from '../ui';
import { gearPlanner, kitSummaryPanel } from './planner';

export function hobbyView(id: string): HTMLElement {
  const hobby = getHobby(id);
  if (!hobby) {
    return h('div', { class: 'container' }, h('div', { class: 'page-head' }, emptyState('We could not find that hobby', 'It may have been removed.', linkButton('/', 'See all hobbies', 'primary'))));
  }

  const state = store.get();
  const trial = activeTrialFor(hobby.id);
  const adopted = findAdopted(hobby.id);
  const choices = trial ? trial.gear : completeChoices(hobby, state.drafts[hobby.id]);
  const saved = state.saved.includes(hobby.id);
  const earlier = state.trials.filter((t) => t.hobbyId === hobby.id && t.status !== 'active');
  const waiting = waitItems(hobby);
  const waitTotal = waiting.reduce((sum, g) => sum + (g.usedPrice ?? g.newPrice), 0);
  const sum = summarise(hobby, choices);

  const onPick = (itemId: string, how: Parameters<typeof setDraftChoice>[2]): void => {
    if (trial) setTrialGear(trial.id, itemId, how);
    else setDraftChoice(hobby.id, itemId, how);
  };

  const startButton = trial
    ? linkButton(`/trial/${trial.id}`, 'Continue your trial', 'primary', true)
    : button(
        'Start the 7-day trial',
        () => {
          const trialId = startTrial(hobby.id);
          if (trialId) go(`/trial/${trialId}`);
        },
        'primary',
        { icon: icon('play', 16, true) },
      );

  const aside = h(
    'aside',
    { class: 'aside panel sticky', attrs: { 'aria-label': 'Your trial' } },
    kitSummaryPanel(hobby, choices),
    h('hr', { class: 'rule' }),
    startButton,
    adopted ? linkButton(`/log/${hobby.id}`, 'Open your tracker', 'ghost') : null,
    button(saved ? 'Saved' : 'Save for later', () => toggleSaved(hobby.id), 'quiet', { icon: icon('bookmark', 16, saved) }),
    trial
      ? null
      : h(
          'ul',
          { class: 'start-notes' },
          h('li', null, 'Day 1 is today. You can move the start date.'),
          h('li', null, 'Your kit choices are saved and can change at any time.'),
          h('li', null, 'Nothing is bought through Sampler.'),
        ),
  );

  const plan = h(
    'ol',
    { class: 'plan' },
    hobby.plan.map((d, i) =>
      h(
        'li',
        { class: 'plan-day' },
        h('span', { class: 'plan-num' }, String(i + 1)),
        h(
          'div',
          { class: 'plan-body' },
          h('div', { class: 'plan-top' }, h('h3', null, d.title), h('span', { class: 'tag num' }, `${d.minutes} min`)),
          h('p', null, d.task),
          h('p', { class: 'plan-tip' }, h('strong', null, 'Tip. '), d.tip),
        ),
      ),
    ),
  );

  const main = h(
    'div',
    { class: 'hobby-main' },
    h('section', { class: 'block', attrs: { id: 'sec-plan' } }, sectionHeading('The seven-day plan', 'One small task a day. Skipping a day is fine: the plan waits for you.'), plan),
    h(
      'section',
      { class: 'block', attrs: { id: 'sec-gear' } },
      sectionHeading('Gear: borrow, rent or buy', 'Pick how to get each item. Borrow first, rent next, buy used before new. Prices are estimates in your chosen currency.'),
      gearPlanner({ hobby, choices, onPick }),
      h(
        'div',
        { class: 'ladder' },
        h('p', { class: 'kicker small' }, 'The order to try'),
        h('p', { class: 'muted' }, 'Borrow first, then rent, then buy used, and only then buy new. Each step costs more and is harder to undo.'),
      ),
      linkButton(`/rent`, 'Open the rent vs buy calculator', 'ghost'),
    ),
    h(
      'section',
      { class: 'block', attrs: { id: 'sec-fit' } },
      sectionHeading('Is it for you?'),
      h(
        'div',
        { class: 'two-col' },
        h('div', { class: 'panel' }, h('h3', { class: 'mini-title' }, 'You may love it if'), h('ul', { class: 'check-list' }, hobby.loveIf.map((t) => h('li', null, t)))),
        h('div', { class: 'panel' }, h('h3', { class: 'mini-title' }, 'You may want to skip it if'), h('ul', { class: 'check-list warn' }, hobby.skipIf.map((t) => h('li', null, t)))),
      ),
    ),
    h(
      'section',
      { class: 'block' },
      sectionHeading('Try it with no purchase at all'),
      h('ul', { class: 'check-list' }, hobby.tryFree.map((t) => h('li', null, t))),
    ),
    h(
      'section',
      { class: 'block', attrs: { id: 'sec-after' } },
      sectionHeading('If you keep going'),
      h(
        'div',
        { class: 'two-col' },
        h(
          'div',
          { class: 'panel' },
          h('h3', { class: 'mini-title' }, 'What it costs after week one'),
          h('p', { class: 'big-figure num' }, `${money(hobby.monthlyCost)} a month`),
          h('p', { class: 'muted' }, 'A typical figure for supplies, classes and upgrades once you are hooked.'),
          waiting.length > 0 ? h('p', { class: 'muted small' }, `Items to hold off on until you are sure add up to about ${money(waitTotal)} if bought used where possible.`) : null,
        ),
        h('div', { class: 'panel' }, h('h3', { class: 'mini-title' }, 'Milestones to look forward to'), h('ul', { class: 'check-list' }, hobby.milestones.map((t) => h('li', null, t)))),
      ),
    ),
    earlier.length > 0
      ? h(
          'section',
          { class: 'block' },
          sectionHeading('Your earlier tries'),
          h(
            'ul',
            { class: 'plain-list' },
            earlier.map((t) =>
              h('li', null, h('a', { set: { href: href(`/trial/${t.id}`) } }, `Started ${t.startedAt}`), t.verdict ? ` · ${DECISION_PAST[t.verdict.decision]}` : ' · No verdict recorded'),
            ),
          ),
        )
      : null,
  );

  return h(
    'div',
    { class: 'container' },
    h(
      'header',
      { class: `hobby-head ${toneClass(hobby)}` },
      h('a', { class: 'back', set: { href: href('/') } }, icon('back', 16), 'All hobbies'),
      h(
        'div',
        { class: 'hobby-hero' },
        h(
          'div',
          { class: 'hobby-intro' },
          h('p', { class: 'kicker' }, `${hobby.category} · ${settingLabel(hobby.setting)}`),
          h('h1', { class: 'display' }, hobby.name),
          h('p', { class: 'lede' }, hobby.blurb),
        ),
        h('div', { class: 'hobby-art' }, hobbyArt(hobby, 'art art-wide')),
      ),
      h(
        'dl',
        { class: 'facts' },
        fact('Time per day', `${hobby.minutesPerDay} min`, 'For seven days'),
        fact('Week-one kit', sum.planned === 0 ? 'Free' : money(sum.planned), sum.saved > 0 ? `${money(sum.saved)} less than buying new` : 'Your current plan'),
        fact('Effort', difficultyLabel(hobby.difficulty), hobby.messy ? 'Can get messy' : 'Stays tidy'),
        fact('After week one', `${money(hobby.monthlyCost)}/mo`, 'Typical, if you keep going'),
      ),
      jumpNav(),
    ),
    h('div', { class: 'hobby-layout' }, main, aside),
  );
}

const JUMPS: [string, string][] = [
  ['sec-plan', 'Plan'],
  ['sec-gear', 'Gear'],
  ['sec-fit', 'Is it for you?'],
  ['sec-after', 'After week one'],
];

function jumpNav(): HTMLElement {
  return h(
    'nav',
    { class: 'jump', attrs: { 'aria-label': 'On this page' } },
    JUMPS.map(([id, label]) =>
      h('button', { class: 'jump-link', set: { type: 'button' }, on: { click: () => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) } }, label),
    ),
  );
}
