import type { Hobby, Settings } from './types';
import { h } from './lib/dom';
import { gearArt, gearArtKey, hobbyArt } from './art';
import { icon } from './lib/icons';
import { cheapestKit } from './lib/kit';
import { formatMoney } from './lib/money';
import { href } from './router';
import { store } from './store';
import { activeTrialFor, findAdopted, toggleSaved } from './actions';

/** The class that gives an element its hobby's own colour (--cat, set in base.css). */
export function toneClass(hobby: Hobby): string {
  return `tone-${hobby.id}`;
}

export function settings(): Settings {
  return store.get().settings;
}

export function money(usd: number, exact = false): string {
  return formatMoney(usd, settings(), exact);
}

export function pageHeading(kicker: string, title: string, lede?: string): HTMLElement {
  return h(
    'header',
    { class: 'page-head' },
    kicker ? h('p', { class: 'kicker' }, kicker) : null,
    h('h1', { class: 'display' }, title),
    lede ? h('p', { class: 'lede' }, lede) : null,
  );
}

export function sectionHeading(title: string, note?: string): HTMLElement {
  return h('div', { class: 'section-head' }, h('h2', { class: 'section-title' }, title), note ? h('p', { class: 'muted' }, note) : null);
}

export function linkButton(to: string, label: string, kind: 'primary' | 'ghost' | 'quiet' = 'primary', withArrow = false): HTMLAnchorElement {
  return h('a', { class: `btn btn-${kind}`, set: { href: href(to) } }, label, withArrow ? icon('arrow', 16) : null);
}

export function button(label: string, onClick: () => void, kind: 'primary' | 'ghost' | 'quiet' | 'danger' = 'ghost', extra?: { icon?: SVGElement; disabled?: boolean; title?: string }): HTMLButtonElement {
  return h(
    'button',
    {
      class: `btn btn-${kind}`,
      set: { type: 'button', disabled: extra?.disabled ?? false, ...(extra?.title ? { title: extra.title } : {}) },
      on: { click: onClick },
    },
    extra?.icon ?? null,
    label,
  );
}

export function fact(label: string, value: string, hint?: string): HTMLElement {
  return h(
    'div',
    { class: 'fact' },
    h('dt', null, label),
    h('dd', null, value),
    hint ? h('span', { class: 'fact-hint' }, hint) : null,
  );
}

export function emptyState(title: string, body: string, action?: HTMLElement): HTMLElement {
  return h('div', { class: 'empty' }, h('h3', null, title), h('p', { class: 'muted' }, body), action ?? null);
}

/** A one-to-five rating row with captions at the ends. */
export function ratingInput(value: number, onChange: (n: number) => void, labels: [string, string], name: string): HTMLElement {
  const group = h('div', { class: 'rating', attrs: { role: 'radiogroup', 'aria-label': name } });
  const buttons: HTMLButtonElement[] = [];
  const paint = (current: number): void => {
    buttons.forEach((b, i) => {
      const on = i + 1 === current;
      b.setAttribute('aria-checked', String(on));
      b.classList.toggle('on', i + 1 <= current && current > 0);
      b.tabIndex = on || (current === 0 && i === 0) ? 0 : -1;
    });
  };
  for (let n = 1; n <= 5; n += 1) {
    const b = h(
      'button',
      {
        class: 'rating-dot',
        attrs: { role: 'radio', 'aria-label': `${n} of 5` },
        set: { type: 'button' },
        on: {
          click: () => {
            onChange(n);
            paint(n);
          },
          keydown: (e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
              e.preventDefault();
              const next = Math.min(5, Math.max(1, (value || 0) + 1));
              value = next;
              onChange(next);
              paint(next);
              buttons[next - 1]?.focus();
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
              e.preventDefault();
              const next = Math.max(1, (value || 2) - 1);
              value = next;
              onChange(next);
              paint(next);
              buttons[next - 1]?.focus();
            }
          },
        },
      },
      String(n),
    );
    buttons.push(b);
    group.appendChild(b);
  }
  paint(value);
  return h('div', { class: 'rating-wrap' }, group, h('div', { class: 'rating-labels' }, h('span', null, labels[0]), h('span', null, labels[1])));
}

/** Tiny line chart of daily ratings. */
export function sparkline(values: number[], max = 5): HTMLElement {
  if (values.length < 2) return h('span', { class: 'muted small' }, 'Rate two days to see a trend');
  const w = 140;
  const hgt = 36;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * (w - 8) + 4;
    const y = hgt - 4 - ((v - 1) / (max - 1)) * (hgt - 8);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${hgt}`);
  svg.setAttribute('class', 'spark');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Daily enjoyment: ${values.join(', ')}`);
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  line.setAttribute('points', pts.join(' '));
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', 'currentColor');
  line.setAttribute('stroke-width', '1.8');
  line.setAttribute('stroke-linecap', 'round');
  line.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(line);
  const last = pts[pts.length - 1]?.split(',');
  if (last) {
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('cx', last[0] ?? '0');
    dot.setAttribute('cy', last[1] ?? '0');
    dot.setAttribute('r', '3');
    dot.setAttribute('fill', 'var(--accent)');
    svg.appendChild(dot);
  }
  return h('span', { class: 'spark-wrap' }, svg);
}

let toastTimer: number | undefined;

export function toast(message: string): void {
  let region = document.getElementById('toast');
  if (!region) {
    region = h('div', { attrs: { id: 'toast', role: 'status', 'aria-live': 'polite' }, class: 'toast' });
    document.body.appendChild(region);
  }
  region.textContent = message;
  region.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => region?.classList.remove('show'), 2600);
}

/** The drawing of a piece of gear in a small framed tile. Falls back to nothing if no drawing exists. */
export function gearThumb(hobbyId: string, gearId: string, name: string, size: 'sm' | 'md' = 'md'): HTMLElement | null {
  if (!gearArtKey(hobbyId, gearId)) return null;
  return h('span', { class: `thumb thumb-${size}`, attrs: { 'aria-hidden': 'true' } }, gearArt(hobbyId, gearId, name));
}

export function difficultyLabel(n: 1 | 2 | 3): string {
  return n === 1 ? 'Gentle' : n === 2 ? 'Steady' : 'Demanding';
}

export function settingLabel(s: Hobby['setting']): string {
  return s === 'indoor' ? 'Indoors' : s === 'outdoor' ? 'Outdoors' : 'Indoors or out';
}

export function hobbyCard(hobby: Hobby, note?: string): HTMLElement {
  const saved = store.get().saved.includes(hobby.id);
  const active = activeTrialFor(hobby.id);
  const adopted = findAdopted(hobby.id);
  const status = adopted ? 'Your hobby' : active ? 'Trial in progress' : null;
  const kit = cheapestKit(hobby);

  const bookmark = h(
    'button',
    {
      class: `bookmark${saved ? ' on' : ''}`,
      attrs: { 'aria-pressed': String(saved), 'aria-label': saved ? `Remove ${hobby.name} from saved` : `Save ${hobby.name}` },
      set: { type: 'button' },
      on: {
        click: (e) => {
          e.preventDefault();
          e.stopPropagation();
          toggleSaved(hobby.id);
        },
      },
    },
    icon('bookmark', 18, saved),
  );

  return h(
    'article',
    { class: `card hobby-card ${toneClass(hobby)}` },
    h('a', { class: 'card-link', set: { href: href(`/hobby/${hobby.id}`) }, attrs: { 'aria-label': hobby.name } }),
    h('div', { class: 'card-art' }, hobbyArt(hobby), status ? h('span', { class: 'badge badge-float' }, status) : null, bookmark),
    h(
      'div',
      { class: 'card-body' },
      h('p', { class: 'kicker small' }, `${hobby.category} · ${settingLabel(hobby.setting)}`),
      h('h3', { class: 'card-title' }, hobby.name),
      h('p', { class: 'muted' }, hobby.tagline),
      note ? h('p', { class: 'card-note' }, note) : null,
      h(
        'p',
        { class: 'card-meta' },
        h('span', null, `${hobby.minutesPerDay} min a day`),
        h('span', { class: 'dot-sep', attrs: { 'aria-hidden': 'true' } }, '·'),
        h('span', null, kit === 0 ? 'Free to start' : `Kit from ${money(kit)}`),
      ),
    ),
  );
}
