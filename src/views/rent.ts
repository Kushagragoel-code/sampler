import { clear, h } from '../lib/dom';
import { HOBBIES } from '../data/hobbies';
import { adviceFor, compareRentBuy } from '../lib/rentbuy';
import { convert, currencySymbol, formatLocal } from '../lib/money';
import { href } from '../router';
import { gearThumb, pageHeading, sectionHeading, settings } from '../ui';

interface Calc {
  /** All amounts are in the chosen currency, not dollars. */
  priceNew: number;
  priceUsed: number;
  rent: number;
  weeks: number;
  resalePct: number;
}

interface RentableRow {
  key: string;
  hobbyId: string;
  itemId: string;
  itemName: string;
  label: string;
  newUsd: number;
  usedUsd: number | null;
  rentUsd: number;
}

function rentable(): RentableRow[] {
  const rows: RentableRow[] = [];
  for (const hobby of HOBBIES) {
    for (const item of hobby.gear) {
      if (item.rentPerWeek === null) continue;
      rows.push({ key: `${hobby.id}:${item.id}`, hobbyId: hobby.id, itemId: item.id, itemName: item.name, label: `${hobby.name}: ${item.name}`, newUsd: item.newPrice, usedUsd: item.usedPrice, rentUsd: item.rentPerWeek });
    }
  }
  return rows;
}

const calc: Calc = { priceNew: 0, priceUsed: 0, rent: 0, weeks: 6, resalePct: 50 };
let seeded = false;
let selectedKey = '';

function load(row: RentableRow): void {
  const s = settings();
  calc.priceNew = Math.round(convert(row.newUsd, s));
  calc.priceUsed = Math.round(convert(row.usedUsd ?? row.newUsd * 0.55, s));
  calc.rent = Math.round(convert(row.rentUsd, s));
}

const LADDER: { name: string; where: string; when: string }[] = [
  { name: 'Borrow', where: 'Friends, family, neighbourhood groups, hobby clubs, and libraries that lend tools, instruments and equipment.', when: 'Always first. It costs nothing and tells you the most.' },
  { name: 'Rent', where: 'Music, camera and outdoor shops, climbing gyms, and local rental counters. Ask whether rent counts toward buying.', when: 'When you cannot borrow it and the item is pricey.' },
  { name: 'Buy used', where: 'Local classifieds, club noticeboards, charity shops and second-hand marketplaces. Test it before you pay.', when: 'When you know you will use it for months.' },
  { name: 'Buy new', where: 'A shop you trust, after a proper verdict.', when: 'Only for the one thing that held you back during the trial.' },
];

export function rentView(query: URLSearchParams): HTMLElement {
  const rows = rentable();
  const preselect = query.get('item');
  if (!seeded || (preselect && preselect !== selectedKey)) {
    const initial = rows.find((r) => r.key === (preselect ?? '')) ?? rows[0];
    if (initial) {
      load(initial);
      selectedKey = initial.key;
    }
    seeded = true;
  }
  const s = settings();
  const results = h('div', { class: 'rb-results', attrs: { 'aria-live': 'polite' } });

  const paint = (): void => {
    clear(results);
    const r = compareRentBuy({
      priceNew: calc.priceNew,
      priceUsed: calc.priceUsed > 0 ? calc.priceUsed : null,
      rentPerWeek: calc.rent,
      weeks: calc.weeks,
      resale: calc.resalePct / 100,
    });
    const options: { id: 'rent' | 'used' | 'new'; title: string; value: number; sub: string }[] = [
      { id: 'rent', title: 'Rent', value: r.rent, sub: `${calc.weeks} ${calc.weeks === 1 ? 'week' : 'weeks'} at ${formatLocal(calc.rent, s)} a week` },
    ];
    if (r.buyUsed !== null) options.push({ id: 'used', title: 'Buy used', value: r.buyUsed, sub: `${formatLocal(calc.priceUsed, s)} now, minus resale` });
    options.push({ id: 'new', title: 'Buy new', value: r.buyNew, sub: `${formatLocal(calc.priceNew, s)} now, minus resale` });

    results.appendChild(
      h(
        'div',
        { class: 'rb-cards' },
        options.map((o) =>
          h(
            'div',
            { class: `rb-card${o.id === r.cheapest ? ' best' : ''}` },
            o.id === r.cheapest ? h('span', { class: 'badge badge-accent' }, 'Cheapest') : null,
            h('p', { class: 'kicker small' }, o.title),
            h('p', { class: 'rb-figure num' }, formatLocal(o.value, s)),
            h('p', { class: 'muted small' }, o.sub),
          ),
        ),
      ),
    );
    const be = r.breakEvenUsed ?? r.breakEvenNew;
    results.appendChild(
      h(
        'div',
        { class: 'panel rb-advice' },
        h('p', null, adviceFor(r, calc.weeks)),
        be !== null ? h('p', { class: 'muted small' }, `Break-even: buying ${r.breakEvenUsed !== null ? 'used ' : ''}starts to beat renting after about ${be} ${be === 1 ? 'week' : 'weeks'}, if you resell at ${calc.resalePct}% of the price.`) : null,
      ),
    );
  };

  const numberField = (id: string, label: string, get: () => number, set: (n: number) => void, suffix?: string): HTMLElement => {
    const input = h('input', {
      class: 'input',
      set: { type: 'number', id, min: '0', step: '1', value: String(get()) },
      on: {
        input: (e) => {
          set(Math.max(0, Number((e.target as HTMLInputElement).value) || 0));
          paint();
        },
      },
    });
    return h('div', { class: 'field' }, h('label', { set: { htmlFor: id } }, suffix ? `${label} (${suffix})` : label), input);
  };

  const preview = h('div', { class: 'rb-preview' });
  const paintPreview = (): void => {
    clear(preview);
    const row = rows.find((r) => r.key === selectedKey);
    if (!row) return;
    const hobby = HOBBIES.find((x) => x.id === row.hobbyId);
    preview.append(
      gearThumb(row.hobbyId, row.itemId, row.itemName) ?? '',
      h('div', null, h('p', { class: 'rb-preview-name' }, row.itemName), h('p', { class: 'muted small' }, `For ${hobby?.name.toLowerCase() ?? 'this hobby'}`)),
    );
  };
  paintPreview();

  const picker = h(
    'select',
    {
      class: 'select',
      set: { id: 'rb-item' },
      on: {
        change: (e) => {
          const row = rows.find((r) => r.key === (e.target as HTMLSelectElement).value);
          if (!row) return;
          selectedKey = row.key;
          load(row);
          paintPreview();
          // Fill the inputs from the new item without redrawing the whole page.
          for (const [id, value] of [['rb-new', calc.priceNew], ['rb-used', calc.priceUsed], ['rb-rent', calc.rent]] as const) {
            const el = document.getElementById(id);
            if (el instanceof HTMLInputElement) el.value = String(value);
          }
          paint();
        },
      },
    },
    rows.map((r) => h('option', { set: { value: r.key, selected: r.key === selectedKey } }, r.label)),
  );

  const weeksLabel = h('span', { class: 'num' }, `${calc.weeks} ${calc.weeks === 1 ? 'week' : 'weeks'}`);
  const weeks = h('input', {
    class: 'range',
    set: { type: 'range', id: 'rb-weeks', min: '1', max: '52', step: '1', value: String(calc.weeks) },
    on: {
      input: (e) => {
        calc.weeks = Number((e.target as HTMLInputElement).value);
        weeksLabel.textContent = `${calc.weeks} ${calc.weeks === 1 ? 'week' : 'weeks'}`;
        paint();
      },
    },
  });
  const resaleLabel = h('span', { class: 'num' }, `${calc.resalePct}%`);
  const resale = h('input', {
    class: 'range',
    set: { type: 'range', id: 'rb-resale', min: '0', max: '90', step: '5', value: String(calc.resalePct) },
    on: {
      input: (e) => {
        calc.resalePct = Number((e.target as HTMLInputElement).value);
        resaleLabel.textContent = `${calc.resalePct}%`;
        paint();
      },
    },
  });

  paint();

  const table = h(
    'div',
    { class: 'table-wrap' },
    h(
      'table',
      { class: 'table' },
      h('caption', { class: 'sr-only' }, 'Rentable gear and when buying beats renting'),
      h('thead', null, h('tr', null, ['Item', 'Rent a week', 'Buy used', 'Buy new', 'Buying wins after'].map((t) => h('th', { set: { scope: 'col' } }, t)))),
      h(
        'tbody',
        null,
        rows.map((r) => {
          const price = r.usedUsd ?? r.newUsd;
          const weeksToBreak = Math.max(1, Math.ceil((price * 0.5) / r.rentUsd));
          return h(
            'tr',
            null,
            h('th', { set: { scope: 'row' } }, h('span', { class: 'row-item' }, gearThumb(r.hobbyId, r.itemId, r.itemName, 'sm'), r.label)),
            h('td', { class: 'num' }, formatLocal(convert(r.rentUsd, s), s)),
            h('td', { class: 'num' }, r.usedUsd === null ? 'n/a' : formatLocal(convert(r.usedUsd, s), s)),
            h('td', { class: 'num' }, formatLocal(convert(r.newUsd, s), s)),
            h('td', { class: 'num' }, `${weeksToBreak} weeks`),
          );
        }),
      ),
    ),
  );

  return h(
    'div',
    { class: 'container' },
    pageHeading('', 'When does buying beat renting?', 'Pick an item or type your own prices, say how long you will use it, and see which route costs least once resale value is counted.'),
    h(
      'div',
      { class: 'rb-layout' },
      h(
        'div',
        { class: 'panel form-stack' },
        h('div', { class: 'field' }, h('label', { set: { htmlFor: 'rb-item' } }, 'Start from an item'), preview, picker, h('p', { class: 'muted small' }, 'Or type your own prices below. Everything is in your currency.')),
        h('div', { class: 'form-grid' }, numberField('rb-new', 'Price new', () => calc.priceNew, (n) => (calc.priceNew = n), currencySymbol(s)), numberField('rb-used', 'Price used', () => calc.priceUsed, (n) => (calc.priceUsed = n), currencySymbol(s)), numberField('rb-rent', 'Rent per week', () => calc.rent, (n) => (calc.rent = n), currencySymbol(s))),
        h('div', { class: 'field' }, h('label', { set: { htmlFor: 'rb-weeks' } }, 'How long will you use it? ', weeksLabel), weeks),
        h('div', { class: 'field' }, h('label', { set: { htmlFor: 'rb-resale' } }, 'How much of the price could you get back when you resell? ', resaleLabel), resale, h('p', { class: 'muted small' }, 'Well-kept used gear often resells for about half of what you paid.')),
      ),
      results,
    ),
    h(
      'section',
      { class: 'section' },
      sectionHeading('The order to try'),
      h(
        'ol',
        { class: 'ladder-list' },
        LADDER.map((l, i) => h('li', { class: 'ladder-step' }, h('span', { class: 'step-num' }, String(i + 1).padStart(2, '0')), h('div', null, h('h3', null, l.name), h('p', { class: 'muted' }, l.where), h('p', { class: 'small' }, h('strong', null, 'When: '), l.when)))),
      ),
    ),
    h('section', { class: 'section' }, sectionHeading('Gear you can rent in Sampler', 'Resale assumed at half of the used price. Estimates only, so check local prices.'), table),
    h('p', { class: 'muted small foot-note' }, 'Looking for something to try? ', h('a', { set: { href: href('/') } }, 'Browse the hobbies'), '.'),
  );
}
