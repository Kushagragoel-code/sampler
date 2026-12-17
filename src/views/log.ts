import type { AdoptedHobby } from '../types';
import { h } from '../lib/dom';
import { hobbyBadge } from '../art';
import { getHobby } from '../data/hobbies';
import { formatDay, formatMinutes, todayISO } from '../lib/dates';
import { toUsd, currencySymbol } from '../lib/money';
import { costPerHour, heatmap, milestones, monthlyHours, totalMinutes, totalSpendUsd, weekStreak } from '../lib/stats';
import { go, href } from '../router';
import { addSpend, deleteSession, deleteSpend, logSession, retireHobby, setGoal } from '../actions';
import { store } from '../store';
import { button, emptyState, fact, linkButton, money, pageHeading, ratingInput, sectionHeading, settings, toast, toneClass } from '../ui';

const SVG_NS = 'http://www.w3.org/2000/svg';

function bucket(minutes: number): number {
  if (minutes <= 0) return 0;
  if (minutes < 20) return 1;
  if (minutes < 45) return 2;
  if (minutes < 90) return 3;
  return 4;
}

function heatmapSvg(adopted: AdoptedHobby): SVGElement {
  const weeks = heatmap(adopted.sessions, todayISO(), 16);
  const cell = 16;
  const gap = 4;
  const left = 0;
  const w = weeks.length * (cell + gap) - gap;
  const hh = 7 * (cell + gap) - gap;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${w + left} ${hh}`);
  svg.setAttribute('class', 'heatmap');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Sessions over the last sixteen weeks');
  weeks.forEach((col, x) => {
    col.forEach((day, y) => {
      const rect = document.createElementNS(SVG_NS, 'rect');
      rect.setAttribute('x', String(left + x * (cell + gap)));
      rect.setAttribute('y', String(y * (cell + gap)));
      rect.setAttribute('width', String(cell));
      rect.setAttribute('height', String(cell));
      rect.setAttribute('rx', '4');
      rect.setAttribute('class', `heat heat-${day.future ? 'f' : bucket(day.minutes)}`);
      const title = document.createElementNS(SVG_NS, 'title');
      title.textContent = day.future ? formatDay(day.date) : `${formatDay(day.date)}: ${day.minutes > 0 ? formatMinutes(day.minutes) : 'no session'}`;
      rect.appendChild(title);
      svg.appendChild(rect);
    });
  });
  return svg;
}

function monthBars(adopted: AdoptedHobby): HTMLElement {
  const bars = monthlyHours(adopted.sessions, todayISO(), 6);
  const max = Math.max(...bars.map((b) => b.hours), 1);
  return h(
    'div',
    { class: 'month-bars', attrs: { role: 'img', 'aria-label': `Hours per month: ${bars.map((b) => `${b.label} ${b.hours.toFixed(1)}`).join(', ')}` } },
    bars.map((b) =>
      h(
        'div',
        { class: 'month-col' },
        h('span', { class: 'month-val num small' }, b.hours > 0 ? b.hours.toFixed(1) : ''),
        h('span', { class: 'month-bar', attrs: { style: `height:${Math.max(3, (b.hours / max) * 100)}%` } }),
        h('span', { class: 'month-label small' }, b.label),
      ),
    ),
  );
}

function sessionForm(adopted: AdoptedHobby): HTMLElement {
  let rating = 0;
  const date = h('input', { class: 'input', set: { type: 'date', id: 'sess-date', value: todayISO(), max: todayISO() } });
  const minutes = h('input', { class: 'input', set: { type: 'number', id: 'sess-min', min: '1', max: '720', placeholder: '30' } });
  const note = h('textarea', { class: 'textarea textarea-sm', set: { id: 'sess-note', placeholder: 'Optional: what you worked on' } });

  return h(
    'form',
    {
      class: 'panel form-stack',
      attrs: { novalidate: '' },
      on: {
        submit: (e) => {
          e.preventDefault();
          const m = Number(minutes.value);
          if (!Number.isFinite(m) || m < 1) {
            toast('Add how many minutes you spent.');
            return;
          }
          if (rating < 1) {
            toast('Rate the session from 1 to 5.');
            return;
          }
          logSession(adopted.hobbyId, date.value || todayISO(), Math.round(m), rating, note.value.trim());
          toast('Session logged.');
        },
      },
    },
    h('h3', { class: 'mini-title' }, 'Log a session'),
    h('div', { class: 'form-grid' }, h('div', { class: 'field' }, h('label', { set: { htmlFor: 'sess-date' } }, 'Date'), date), h('div', { class: 'field' }, h('label', { set: { htmlFor: 'sess-min' } }, 'Minutes'), minutes)),
    h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'How did it feel?'), ratingInput(0, (n) => (rating = n), ['Flat', 'Wonderful'], 'How the session felt, from 1 to 5')),
    h('div', { class: 'field' }, h('label', { set: { htmlFor: 'sess-note' } }, 'Note'), note),
    h('div', { class: 'btn-row' }, h('button', { class: 'btn btn-primary', set: { type: 'submit' } }, 'Save session')),
  );
}

function spendSection(adopted: AdoptedHobby): HTMLElement {
  const s = settings();
  const label = h('input', { class: 'input', set: { type: 'text', id: 'sp-label', placeholder: 'What did you buy or rent?' } });
  const amount = h('input', { class: 'input', set: { type: 'number', id: 'sp-amt', min: '0', step: '1', placeholder: currencySymbol(s) } });
  const kind = h(
    'select',
    { class: 'select', set: { id: 'sp-kind' } },
    h('option', { set: { value: 'used' } }, 'Bought used'),
    h('option', { set: { value: 'new' } }, 'Bought new'),
    h('option', { set: { value: 'rent' } }, 'Rented'),
    h('option', { set: { value: 'class' } }, 'Class or session'),
    h('option', { set: { value: 'supplies' } }, 'Supplies'),
  );
  const rows = [...adopted.spend].sort((a, b) => b.date.localeCompare(a.date));

  return h(
    'div',
    { class: 'panel form-stack' },
    h('h3', { class: 'mini-title' }, 'What it has cost'),
    rows.length === 0
      ? h('p', { class: 'muted small' }, 'No spending recorded. Gear from your trial kit appears here automatically.')
      : h(
          'ul',
          { class: 'ledger' },
          rows.map((r) =>
            h(
              'li',
              null,
              h('span', null, h('strong', null, r.label), h('span', { class: 'muted small' }, ` · ${formatDay(r.date)}`)),
              h('span', { class: 'num' }, money(r.amountUsd, true)),
              h('button', { class: 'icon-btn', set: { type: 'button', title: 'Remove' }, attrs: { 'aria-label': `Remove ${r.label}` }, on: { click: () => deleteSpend(adopted.hobbyId, r.id) } }, '×'),
            ),
          ),
        ),
    h(
      'form',
      {
        class: 'form-stack',
        attrs: { novalidate: '' },
        on: {
          submit: (e) => {
            e.preventDefault();
            const value = Number(amount.value);
            if (!label.value.trim() || !Number.isFinite(value) || value < 0 || amount.value === '') {
              toast('Add a name and an amount.');
              return;
            }
            const k = kind.value;
            const kinds = ['used', 'new', 'rent', 'class', 'supplies'] as const;
            const chosen = kinds.find((x) => x === k) ?? 'supplies';
            addSpend(adopted.hobbyId, todayISO(), label.value.trim(), toUsd(value, s), chosen);
            toast('Added.');
          },
        },
      },
      h('div', { class: 'form-grid' }, h('div', { class: 'field' }, h('label', { set: { htmlFor: 'sp-label' } }, 'Item'), label), h('div', { class: 'field' }, h('label', { set: { htmlFor: 'sp-amt' } }, `Amount (${s.currency})`), amount), h('div', { class: 'field' }, h('label', { set: { htmlFor: 'sp-kind' } }, 'Kind'), kind)),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn btn-ghost', set: { type: 'submit' } }, 'Add to the ledger')),
    ),
  );
}

function tracker(adopted: AdoptedHobby): HTMLElement | null {
  const hobby = getHobby(adopted.hobbyId);
  if (!hobby) return null;
  const minutes = totalMinutes(adopted.sessions);
  const spend = totalSpendUsd(adopted.spend);
  const perHour = costPerHour(spend, minutes);
  const streak = weekStreak(adopted.sessions, todayISO());
  const list = [...adopted.sessions].sort((a, b) => b.date.localeCompare(a.date));
  const goal = h('input', {
    class: 'input',
    set: { type: 'text', id: 'goal', value: adopted.goal, placeholder: 'For example: play three songs by March' },
    on: { input: (e) => setGoal(adopted.hobbyId, (e.target as HTMLInputElement).value) },
  });
  const ms = milestones(adopted);
  const rate = settings();

  return h(
    'div',
    null,
    h(
      'header',
      { class: `tracker-head ${toneClass(hobby)}` },
      h('div', { class: 'trial-thumb big' }, hobbyBadge(hobby)),
      h('div', null, h('p', { class: 'kicker' }, `Since ${formatDay(adopted.since, true)}`), h('h2', { class: 'display display-md' }, hobby.name), h('div', { class: 'field goal' }, h('label', { set: { htmlFor: 'goal' } }, 'Your goal'), goal)),
    ),
    h(
      'dl',
      { class: 'facts' },
      fact('Sessions', String(adopted.sessions.length)),
      fact('Time', formatMinutes(minutes)),
      fact('Week streak', streak === 0 ? '0' : `${streak} ${streak === 1 ? 'week' : 'weeks'}`, streak === 0 ? 'Log a session to start' : 'In a row'),
      fact('Spent', money(spend, true), perHour === null ? 'Log 30 min to see cost per hour' : `${money(perHour)} per hour so far`),
    ),
    h(
      'div',
      { class: 'tracker-layout' },
      h(
        'div',
        { class: 'tracker-col' },
        sessionForm(adopted),
        h('div', { class: 'panel' }, h('h3', { class: 'mini-title' }, 'The last sixteen weeks'), h('div', { class: 'heat-wrap' }, heatmapSvg(adopted)), h('div', { class: 'heat-legend small muted' }, 'Less', h('span', { class: 'heat-key heat-0' }), h('span', { class: 'heat-key heat-1' }), h('span', { class: 'heat-key heat-2' }), h('span', { class: 'heat-key heat-3' }), h('span', { class: 'heat-key heat-4' }), 'More')),
        h('div', { class: 'panel' }, h('h3', { class: 'mini-title' }, 'Hours per month'), monthBars(adopted)),
      ),
      h(
        'div',
        { class: 'tracker-col' },
        h(
          'div',
          { class: 'panel' },
          h('h3', { class: 'mini-title' }, 'Milestones'),
          h(
            'ul',
            { class: 'milestones' },
            ms.map((m) => h('li', { class: m.reached ? 'reached' : '' }, h('span', { class: 'ms-dot', attrs: { 'aria-hidden': 'true' } }), h('span', null, m.label), h('span', { class: 'muted small num' }, m.reached ? 'Reached' : m.progress))),
          ),
          h('hr', { class: 'rule' }),
          h('p', { class: 'muted small' }, `Ahead: ${hobby.milestones.join(' · ')}`),
        ),
        spendSection(adopted),
        h(
          'div',
          { class: 'panel' },
          h('h3', { class: 'mini-title' }, 'Next gear to consider'),
          h('p', { class: 'muted small' }, `Rent or buy used first. Currency shown in ${rate.currency}.`),
          h('a', { class: 'btn btn-ghost', set: { href: href('/rent') } }, 'Rent or buy calculator'),
        ),
      ),
    ),
    h(
      'section',
      { class: 'section-tight' },
      sectionHeading('Session history'),
      list.length === 0
        ? h('p', { class: 'muted' }, 'Nothing logged yet. Your first session is the hardest one.')
        : h(
            'ul',
            { class: 'history' },
            list.map((s) =>
              h(
                'li',
                null,
                h('span', { class: 'hist-date num' }, formatDay(s.date, true)),
                h('span', { class: 'hist-main' }, h('strong', { class: 'num' }, formatMinutes(s.minutes)), h('span', { class: 'muted num' }, ` · ${s.enjoyment}/5`), s.note ? h('p', { class: 'muted' }, s.note) : null),
                h('button', { class: 'icon-btn', set: { type: 'button', title: 'Delete session' }, attrs: { 'aria-label': `Delete session on ${formatDay(s.date)}` }, on: { click: () => deleteSession(adopted.hobbyId, s.id) } }, '×'),
              ),
            ),
          ),
    ),
    h(
      'div',
      { class: 'btn-row end-row' },
      button(
        'Retire this hobby',
        () => {
          if (window.confirm('Remove this hobby from My hobbies? Your sessions and spending for it will be deleted.')) {
            retireHobby(adopted.hobbyId);
            go('/log');
          }
        },
        'danger',
      ),
    ),
  );
}

export function logView(hobbyId: string | null): HTMLElement {
  const adoptedList = store.get().hobbies;
  if (adoptedList.length === 0) {
    return h(
      'div',
      { class: 'container' },
      pageHeading('', 'No hobbies tracked yet', 'When you keep a hobby after a trial it appears here. You can log sessions, see your weekly streak, and watch what each hour of it costs.'),
      emptyState('Start with a seven-day trial', 'Finish a trial and choose Keep it to move the hobby here.', h('div', { class: 'btn-row' }, linkButton('/', 'Browse hobbies', 'primary', true), linkButton('/trials', 'See your trials', 'ghost'))),
    );
  }
  const selected = adoptedList.find((a) => a.hobbyId === hobbyId) ?? adoptedList[0];
  if (!selected) return h('div');

  return h(
    'div',
    { class: 'container' },
    pageHeading('', 'Your hobbies', 'Log each session to see hours, streaks and what each hobby costs per hour.'),
    adoptedList.length > 1
      ? h(
          'nav',
          { class: 'chip-row switch', attrs: { 'aria-label': 'Choose a hobby' } },
          adoptedList.map((a) => {
            const hb = getHobby(a.hobbyId);
            return h('a', { class: 'chip', set: { href: href(`/log/${a.hobbyId}`) }, attrs: a.hobbyId === selected.hobbyId ? { 'aria-current': 'page' } : {} }, hb?.name ?? a.hobbyId);
          }),
        )
      : null,
    tracker(selected),
  );
}
