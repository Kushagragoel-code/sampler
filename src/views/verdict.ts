import type { Decision } from '../types';
import { clear, h } from '../lib/dom';
import { icon } from '../lib/icons';
import { getHobby } from '../data/hobbies';
import { formatMinutes } from '../lib/dates';
import { summarise, waitItems } from '../lib/kit';
import { trialDays, trialStats } from '../lib/stats';
import { DECISION_LABEL, DECISION_PAST, suggest } from '../lib/verdict';
import { go, href } from '../router';
import { decide, findTrial } from '../actions';
import { reflectPanel } from './ai';
import { emptyState, linkButton, money, pageHeading, sectionHeading, sparkline, ratingInput } from '../ui';

interface Answers {
  lookForward: number;
  flow: number;
  again: number;
}

const draft = new Map<string, Answers>();

const OUTCOME_COPY: Record<Decision, string> = {
  keep: 'Moves it to My hobbies with a tracker. Your sessions and kit spend carry over.',
  extend: 'Adds seven open practice days, so you can repeat the days that mattered.',
  park: 'Closes the trial and keeps your notes. Come back whenever you like.',
  drop: 'Closes the trial. A week well spent finding out.',
};

export function verdictView(id: string): HTMLElement {
  const trial = findTrial(id);
  const hobby = trial ? getHobby(trial.hobbyId) : undefined;
  if (!trial || !hobby) {
    return h('div', { class: 'container' }, h('div', { class: 'page-head' }, emptyState('We could not find that trial', 'It may have been deleted.', linkButton('/trials', 'See your trials', 'primary'))));
  }

  const stats = trialStats(trial);
  const kit = summarise(hobby, trial.gear, trial.length / 7);
  const recorded = trial.status !== 'active' && trial.verdict;
  const answers: Answers = draft.get(trial.id) ?? {
    lookForward: trial.verdict?.lookForward ?? 0,
    flow: trial.verdict?.flow ?? 0,
    again: trial.verdict?.again ?? 0,
  };
  draft.set(trial.id, answers);

  const notes = trialDays(trial).filter(([, e]) => e.done && e.note.trim().length > 0);

  const suggestionHost = h('div', { class: 'suggestion-host', attrs: { 'aria-live': 'polite' } });
  const decisionsHost = h('div', { class: 'decisions' });

  const paint = (): void => {
    clear(suggestionHost);
    clear(decisionsHost);
    const rated = answers.lookForward > 0 && answers.flow > 0 && answers.again > 0;
    const s = rated
      ? suggest({ ...answers, enjoyment: stats.enjoyment, doneDays: stats.doneDays })
      : null;

    if (s) {
      suggestionHost.appendChild(
        h(
          'div',
          { class: 'suggestion panel' },
          h('p', { class: 'kicker small' }, 'What your answers suggest'),
          h('h3', { class: 'display-sm' }, s.headline),
          h('p', { class: 'muted' }, s.detail),
          h('p', { class: 'muted small' }, 'This is a nudge based on your own numbers. The decision is yours.'),
        ),
      );
    } else {
      suggestionHost.appendChild(h('p', { class: 'muted small' }, 'Answer all three questions to see a suggestion.'));
    }

    if (recorded) return;
    const order: Decision[] = ['keep', 'extend', 'park', 'drop'];
    for (const d of order) {
      const recommended = s?.decision === d;
      decisionsHost.appendChild(
        h(
          'button',
          {
            class: `decision${recommended ? ' recommended' : ''}`,
            set: { type: 'button', disabled: !rated },
            on: {
              click: () => {
                decide(trial.id, d, { lookForward: answers.lookForward, flow: answers.flow, again: answers.again });
                draft.delete(trial.id);
                if (d === 'keep') go(`/log/${hobby.id}`);
                else if (d === 'extend') go(`/trial/${trial.id}?day=8`);
                else go('/trials');
              },
            },
          },
          h('strong', null, DECISION_LABEL[d]),
          h('span', { class: 'muted small' }, OUTCOME_COPY[d]),
          recommended ? h('span', { class: 'badge badge-accent' }, 'Suggested') : null,
        ),
      );
    }
  };

  const question = (key: keyof Answers, text: string, labels: [string, string]): HTMLElement =>
    h(
      'div',
      { class: 'field verdict-q' },
      h('span', { class: 'field-label' }, text),
      ratingInput(
        answers[key],
        (n) => {
          answers[key] = n;
          paint();
        },
        labels,
        text,
      ),
    );

  paint();

  const waiting = waitItems(hobby);

  return h(
    'div',
    { class: 'container' },
    pageHeading('Day seven', `Keep ${hobby.name.toLowerCase()}?`, 'Compare what you did with what you hoped. Answer three questions and Sampler suggests keep, extend, park or drop. The choice is yours.'),
    recorded && trial.verdict
      ? h('div', { class: 'banner' }, h('strong', null, `${DECISION_PAST[trial.verdict.decision]} on ${trial.verdict.decidedAt}.`), ' ', h('a', { set: { href: href(trial.verdict.decision === 'keep' ? `/log/${hobby.id}` : `/hobby/${hobby.id}`) } }, trial.verdict.decision === 'keep' ? 'Open your tracker.' : 'Back to the hobby.'))
      : null,
    h(
      'div',
      { class: 'verdict-layout' },
      h(
        'div',
        { class: 'verdict-main' },
        reflectPanel(trial, hobby),
        h(
          'section',
          { class: 'panel' },
          sectionHeading('Your week in numbers'),
          h(
            'dl',
            { class: 'facts facts-flat' },
            h('div', { class: 'fact' }, h('dt', null, 'Days done'), h('dd', { class: 'num' }, `${stats.doneDays} of ${trial.length}`)),
            h('div', { class: 'fact' }, h('dt', null, 'Time'), h('dd', { class: 'num' }, formatMinutes(stats.minutes))),
            h('div', { class: 'fact' }, h('dt', null, 'Enjoyment'), h('dd', { class: 'num' }, stats.enjoyment === null ? 'None' : `${stats.enjoyment.toFixed(1)} / 5`)),
            h('div', { class: 'fact' }, h('dt', null, 'Kit spend'), h('dd', { class: 'num' }, money(kit.planned))),
          ),
          sparkline(stats.series),
        ),
        notes.length > 0
          ? h(
              'section',
              { class: 'panel' },
              sectionHeading('What you wrote'),
              h(
                'ul',
                { class: 'note-list' },
                notes.map(([day, e]) => h('li', null, h('span', { class: 'note-day num' }, `Day ${day}`), h('span', { class: 'note-rating num' }, `${e.enjoyment}/5`), h('p', null, e.note))),
              ),
            )
          : null,
        h(
          'section',
          { class: 'panel' },
          sectionHeading('Three questions'),
          h(
            'div',
            { class: 'questions' },
            question('lookForward', 'Did I look forward to it?', ['Not once', 'Every day']),
            question('flow', 'Did time disappear while I was doing it?', ['Watched the clock', 'Lost track of time']),
            question('again', 'Would I do it again next week without being told to?', ['Not really', 'Definitely']),
          ),
        ),
      ),
      h(
        'aside',
        { class: 'aside sticky-stack' },
        suggestionHost,
        recorded ? null : h('div', { class: 'panel' }, sectionHeading('Your call'), decisionsHost),
        h(
          'div',
          { class: 'panel' },
          h('h3', { class: 'mini-title' }, 'If you keep it'),
          h('p', { class: 'muted' }, waiting.length > 0 ? `Hold off on ${waiting.map((w) => w.name.toLowerCase()).slice(0, 2).join(' and ')} for another month. Rent or buy used first.` : 'You already have what you need.'),
          h('a', { class: 'btn btn-ghost', set: { href: href('/rent') } }, 'Rent or buy calculator', icon('arrow', 16)),
        ),
      ),
    ),
  );
}
