import type { Acquire, GearItem, Hobby } from '../types';
import { h } from '../lib/dom';
import { ACQUIRE_LABEL, availableMethods, priceFor, summarise } from '../lib/kit';
import { href } from '../router';
import { gearThumb, money } from '../ui';

function methodPrice(item: GearItem, how: Acquire): string {
  if (how === 'borrow') return item.newPrice === 0 ? 'Have it' : 'Free';
  if (how === 'skip') return '—';
  const cost = priceFor(item, how, 1);
  return how === 'rent' ? `${money(cost)} /wk` : money(cost);
}

function gearRow(
  hobby: Hobby,
  item: GearItem,
  current: Acquire,
  onPick: (how: Acquire) => void,
): HTMLElement {
  const methods = availableMethods(item);
  const group = h('div', { class: 'seg', attrs: { role: 'radiogroup', 'aria-label': `How to get: ${item.name}` } });
  for (const how of methods) {
    const on = how === current;
    group.appendChild(
      h(
        'button',
        {
          class: `seg-btn${on ? ' on' : ''}`,
          set: { type: 'button' },
          attrs: { role: 'radio', 'aria-checked': String(on) },
          on: { click: () => onPick(how) },
        },
        h('span', { class: 'seg-name' }, ACQUIRE_LABEL[how]),
        h('span', { class: 'seg-price num' }, methodPrice(item, how)),
      ),
    );
  }

  const extra: string[] = [];
  if (current === 'borrow' && item.borrowTip) extra.push(item.borrowTip);
  if (current === 'rent' && item.rentPerWeek !== null) {
    const buyUsed = item.usedPrice ?? item.newPrice;
    const weeksToBreak = Math.max(1, Math.ceil(buyUsed / item.rentPerWeek));
    extra.push(`Renting stays cheaper than buying used for about ${weeksToBreak} weeks. After that, buying used costs less.`);
  }
  if (current === 'used') extra.push('Check marketplaces and local groups. Most used gear resells for close to what you paid.');
  if (current === 'skip' && !item.essential) extra.push('Not needed this week. It is on your list for after the verdict.');

  const thumb = gearThumb(hobby.id, item.id, item.name);
  return h(
    'li',
    { class: 'gear-item' },
    thumb,
    h(
      'div',
      { class: 'gear-body' },
      h(
        'div',
        { class: 'gear-head' },
        h('h4', { class: 'gear-name' }, item.name),
        item.essential ? h('span', { class: 'badge' }, 'Needed this week') : h('span', { class: 'badge badge-amber' }, 'Wait and see'),
      ),
      h('p', { class: 'muted small' }, item.note),
      group,
      extra.length > 0 ? h('p', { class: 'gear-extra' }, extra.join(' ')) : null,
      item.rentPerWeek !== null
        ? h('a', { class: 'small gear-calc', set: { href: href(`/rent?item=${hobby.id}:${item.id}`) } }, 'Compare rent and buy for this item')
        : null,
    ),
  );
}

export interface PlannerOptions {
  hobby: Hobby;
  choices: Record<string, Acquire>;
  onPick: (itemId: string, how: Acquire) => void;
}

export function gearPlanner(opts: PlannerOptions): HTMLElement {
  const needed = opts.hobby.gear.filter((g) => g.essential);
  const later = opts.hobby.gear.filter((g) => !g.essential);
  const list = (items: GearItem[]): HTMLElement =>
    h(
      'ul',
      { class: 'gear-list' },
      items.map((item) =>
        gearRow(opts.hobby, item, opts.choices[item.id] ?? 'skip', (how) => opts.onPick(item.id, how)),
      ),
    );
  return h('div', { class: 'planner' }, list(needed), later.length > 0 ? h('h3', { class: 'planner-sub' }, 'Wait and see') : null, later.length > 0 ? list(later) : null);
}

/** The running total beside the planner: what you will spend and what you avoid. */
export function kitSummaryPanel(hobby: Hobby, choices: Record<string, Acquire>, weeks = 1): HTMLElement {
  const sum = summarise(hobby, choices, weeks);
  const rows = sum.items.filter((r) => r.cost > 0);
  return h(
    'div',
    { class: 'kit-summary' },
    h('p', { class: 'kicker small' }, weeks > 1 ? `Kit for ${weeks} weeks` : 'Your trial kit'),
    h('p', { class: 'kit-total num' }, money(sum.planned)),
    sum.saved > 0
      ? h('p', { class: 'kit-saved' }, `That is ${money(sum.saved)} less than buying everything new.`)
      : h('p', { class: 'muted small' }, 'Borrow, rent or buy used to bring this down.'),
    rows.length > 0
      ? h(
          'ul',
          { class: 'kit-lines' },
          rows.map((r) =>
            h('li', null, gearThumb(hobby.id, r.item.id, r.item.name, 'sm'), h('span', { class: 'kit-line-name' }, r.item.name), h('span', { class: 'num' }, `${money(r.cost)}`)),
          ),
        )
      : h('p', { class: 'muted small' }, 'Nothing to buy yet.'),
    sum.resaleHope > 0 ? h('p', { class: 'muted small' }, `If you stop after the week, you could resell for roughly ${money(sum.resaleHope)} back.`) : null,
  );
}
