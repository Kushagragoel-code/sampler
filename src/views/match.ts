import { h } from '../lib/dom';
import { icon } from '../lib/icons';
import { HOBBIES } from '../data/hobbies';
import { BUDGET_CAP, QUESTIONS, rankHobbies } from '../lib/quiz';
import { store } from '../store';
import { setQuiz } from '../actions';
import { button, hobbyCard, money, pageHeading } from '../ui';
import { matchAiPanel } from './ai';

/** A finished quiz from an earlier visit opens straight on its results. */
let step = ((): number => {
  const saved = store.get().quiz;
  return saved !== null && QUESTIONS.every((q) => saved[q.id] !== undefined) ? QUESTIONS.length : 0;
})();

function question(): HTMLElement {
  const answers = store.get().quiz ?? {};
  const q = QUESTIONS[step];
  if (!q) return h('div');
  const pct = Math.round((step / QUESTIONS.length) * 100);

  const choose = (optionId: string): void => {
    const next = { ...answers, [q.id]: optionId };
    if (step < QUESTIONS.length - 1) {
      step += 1;
      setQuiz(next);
    } else {
      step = QUESTIONS.length;
      setQuiz(next);
    }
  };

  return h(
    'section',
    { class: 'container quiz' },
    h(
      'div',
      { class: 'quiz-card panel' },
      h(
        'div',
        { class: 'quiz-progress' },
        h('span', { class: 'muted small num' }, `Question ${step + 1} of ${QUESTIONS.length}`),
        h('span', { class: 'progress', attrs: { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct), 'aria-label': 'Quiz progress' } }, h('span', { class: 'progress-fill', attrs: { style: `width:${pct}%` } })),
      ),
      h('h2', { class: 'quiz-q' }, q.prompt),
      q.hint ? h('p', { class: 'muted' }, q.hint) : null,
      h(
        'div',
        { class: 'quiz-options', attrs: { role: 'group', 'aria-label': q.prompt } },
        q.options.map((o) =>
          h(
            'button',
            { class: `quiz-option${answers[q.id] === o.id ? ' on' : ''}`, set: { type: 'button' }, on: { click: () => choose(o.id) } },
            h('strong', null, q.id === 'budget' && BUDGET_CAP[o.id] !== undefined ? `${o.id === 'tiny' ? 'Under' : 'Up to'} ${money(BUDGET_CAP[o.id] ?? 0)}` : o.label),
            o.detail ? h('span', { class: 'muted small' }, o.detail) : null,
          ),
        ),
      ),
      step > 0
        ? h('div', { class: 'btn-row' }, button('Back', () => { step -= 1; setQuiz({ ...answers }); }, 'quiet', { icon: icon('back', 16) }))
        : null,
    ),
  );
}

function results(): HTMLElement {
  const answers = store.get().quiz ?? {};
  const ranked = rankHobbies(HOBBIES, answers, (n) => money(n));
  const top = ranked.slice(0, 3);
  const rest = ranked.slice(3, 6);

  const retake = (): void => {
    step = 0;
    setQuiz(null);
  };

  return h(
    'div',
    null,
    h(
      'div',
      { class: 'container' },
      pageHeading('', 'Three hobbies to try first', 'Based on your time, budget and taste. These are suggestions to test, not verdicts.'),
      h('div', { class: 'btn-row' }, button('Retake the quiz', retake, 'ghost')),
    ),
    h(
      'section',
      { class: 'container section-tight' },
      h(
        'div',
        { class: 'grid' },
        top.map((m, i) => {
          const reasons = m.reasons.slice(0, 2).join('. ');
          const note = reasons || (m.cautions[0] ?? '');
          const card = hobbyCard(m.hobby, i === 0 ? `Best match${reasons ? ` · ${reasons}` : ''}` : note);
          const body = card.querySelector('.card-body');
          if (body && m.cautions.length > 0) {
            body.appendChild(h('p', { class: 'muted small' }, `Worth knowing: ${m.cautions[0]}.`));
          }
          return card;
        }),
      ),
    ),
    rest.length > 0
      ? h(
          'section',
          { class: 'container section' },
          h('h2', { class: 'section-title' }, 'Also worth a look'),
          h('div', { class: 'grid grid-top' }, rest.map((m) => hobbyCard(m.hobby, m.reasons[0] ?? ''))),
        )
      : null,
    h('section', { class: 'container section' }, matchAiPanel()),
  );
}

export function matchView(): HTMLElement {
  const answers = store.get().quiz;
  const complete = answers !== null && QUESTIONS.every((q) => answers[q.id] !== undefined) && step >= QUESTIONS.length;
  if (complete) return results();
  if (answers !== null && step >= QUESTIONS.length) step = QUESTIONS.length - 1;
  return h(
    'div',
    null,
    h('div', { class: 'container' }, pageHeading('', 'Six questions to find what to try', 'Answer for the time and money you have now. You get three hobbies to start with. Your answers stay on this device.')),
    question(),
    h('section', { class: 'container section-tight' }, matchAiPanel()),
  );
}
