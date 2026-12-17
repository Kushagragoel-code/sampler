import assert from 'node:assert/strict';
import { OBJECTS, SCENE_IDS, gearArtKey } from '../src/art';
import { HOBBIES } from '../src/data/hobbies';
import { addDays, diffDays, weekStart } from '../src/lib/dates';
import { buildICS } from '../src/lib/ics';
import { availableMethods, cheapestKit, completeChoices, defaultChoices, priceFor, summarise } from '../src/lib/kit';
import { formatMoney, DEFAULT_RATES } from '../src/lib/money';
import { QUESTIONS, rankHobbies } from '../src/lib/quiz';
import { adviceFor, compareRentBuy } from '../src/lib/rentbuy';
import { costPerHour, heatmap, trialStats, weekStreak } from '../src/lib/stats';
import { suggest } from '../src/lib/verdict';
import { parseState, defaultState } from '../src/store';
import type { Session, Trial } from '../src/types';

let passed = 0;
function test(name: string, fn: () => void): void {
  try {
    fn();
    passed += 1;
  } catch (err) {
    console.error(`FAIL  ${name}`);
    throw err;
  }
}

test('every hobby has a seven-day plan and unique gear ids', () => {
  assert.ok(HOBBIES.length >= 12);
  const ids = new Set<string>();
  for (const h of HOBBIES) {
    assert.ok(!ids.has(h.id), `duplicate hobby ${h.id}`);
    ids.add(h.id);
    assert.equal(h.plan.length, 7, `${h.id} plan length`);
    const gear = new Set(h.gear.map((g) => g.id));
    assert.equal(gear.size, h.gear.length, `${h.id} duplicate gear ids`);
    assert.ok(h.gear.some((g) => g.essential), `${h.id} has no essential gear`);
    for (const g of h.gear) {
      assert.ok(g.newPrice >= 0);
      if (g.usedPrice !== null) assert.ok(g.usedPrice <= g.newPrice, `${h.id}/${g.id} used price above new`);
      if (g.rentPerWeek !== null) assert.ok(g.rentPerWeek > 0);
    }
    for (const d of h.plan) assert.ok(d.minutes > 0 && d.title && d.task && d.tip);
  }
});

test('dates: add, diff and week start', () => {
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(diffDays('2026-12-01', '2026-12-17'), 16);
  assert.equal(weekStart('2026-12-17'), '2026-12-14'); // a Thursday, so Monday 14th
  assert.equal(weekStart('2026-12-13'), '2026-12-07'); // a Sunday belongs to the week before
});

test('kit: pricing, availability and defaults', () => {
  const guitar = HOBBIES.find((h) => h.id === 'guitar');
  assert.ok(guitar);
  const item = guitar.gear.find((g) => g.id === 'guitar');
  assert.ok(item);
  assert.deepEqual(availableMethods(item), ['borrow', 'rent', 'used', 'new', 'skip']);
  assert.equal(priceFor(item, 'borrow'), 0);
  assert.equal(priceFor(item, 'rent', 3), 30);
  assert.equal(priceFor(item, 'used'), 70);
  assert.equal(priceFor(item, 'new'), 130);
  // The default plan for the guitar is the cheapest paid route: renting.
  assert.equal(defaultChoices(guitar).guitar, 'rent');
  // Optional gear is skipped by default.
  assert.equal(defaultChoices(guitar).capo, 'skip');
});

test('kit: summary shows savings against buying everything new', () => {
  for (const h of HOBBIES) {
    const sum = summarise(h, defaultChoices(h));
    assert.ok(sum.planned <= sum.baseline + 1e-9, `${h.id} default plan costs more than all-new`);
    assert.equal(cheapestKit(h), sum.planned);
  }
  const climbing = HOBBIES.find((h) => h.id === 'bouldering');
  assert.ok(climbing);
  const allNew = Object.fromEntries(climbing.gear.map((g) => [g.id, g.newPrice > 0 ? 'new' : 'borrow'] as const));
  const sum = summarise(climbing, allNew);
  assert.equal(sum.saved, 0);
  assert.ok(sum.resaleHope > 0);
});

test('kit: saved choices that are no longer valid are replaced', () => {
  const chess = HOBBIES.find((h) => h.id === 'chess');
  assert.ok(chess);
  const fixed = completeChoices(chess, { account: 'rent', board: 'used' });
  assert.notEqual(fixed.account, 'rent');
  assert.equal(fixed.board, 'used');
});

test('rent or buy: break-even and cheapest route', () => {
  const r = compareRentBuy({ priceNew: 130, priceUsed: 70, rentPerWeek: 10, weeks: 4, resale: 0.5 });
  assert.equal(r.rent, 40);
  assert.equal(r.buyNew, 65);
  assert.equal(r.buyUsed, 35);
  assert.equal(r.cheapest, 'used');
  assert.equal(r.breakEvenUsed, 4);
  const short = compareRentBuy({ priceNew: 130, priceUsed: 70, rentPerWeek: 10, weeks: 1, resale: 0.5 });
  assert.equal(short.cheapest, 'rent');
  assert.ok(adviceFor(short, 1).includes('Renting'));
  const none = compareRentBuy({ priceNew: 100, priceUsed: null, rentPerWeek: 0, weeks: 5, resale: 0 });
  assert.equal(none.breakEvenNew, null);
});

test('quiz: a short, tidy, indoor, hands-on, cheap answer set favours a desk craft', () => {
  const ranked = rankHobbies(HOBBIES, { time: 'short', budget: 'tiny', place: 'indoor', mode: 'hands', social: 'solo', mess: 'tidy' });
  const top = ranked.slice(0, 3).map((m) => m.hobby.id);
  assert.ok(top.some((id) => ['sketching', 'calligraphy', 'embroidery', 'crochet'].includes(id)), `top was ${top.join(',')}`);
  for (const m of ranked) assert.ok(m.score >= 0 && m.score <= 100);
  assert.equal(QUESTIONS.length, 6);
});

test('quiz: wanting the outdoors and movement favours running or climbing', () => {
  const ranked = rankHobbies(HOBBIES, { time: 'long', budget: 'open', place: 'outdoor', mode: 'body', social: 'either', mess: 'fine' });
  assert.equal(ranked[0]?.hobby.id, 'running');
});

function session(date: string, minutes = 30): Session {
  return { id: date, date, minutes, enjoyment: 4, note: '' };
}

test('stats: week streak counts consecutive weeks and survives an empty current week', () => {
  const today = '2026-12-17'; // week of Mon 14th
  const sessions = [session('2026-12-02'), session('2026-12-09'), session('2026-12-10')];
  // Weeks of the 2nd, 7th (the 9th and 10th) are consecutive; the 14th has nothing yet.
  assert.equal(weekStreak(sessions, today), 2);
  assert.equal(weekStreak([...sessions, session('2026-12-15')], today), 3);
  assert.equal(weekStreak([session('2026-11-01')], today), 0);
});

test('stats: heatmap has seven rows per week and marks the future', () => {
  const cols = heatmap([session('2026-12-17', 50)], '2026-12-17', 4);
  assert.equal(cols.length, 4);
  for (const c of cols) assert.equal(c.length, 7);
  const last = cols[3];
  assert.ok(last);
  assert.equal(last[3]?.minutes, 50);
  assert.equal(last[3]?.future, false);
  assert.equal(last[4]?.future, true);
});

test('stats: cost per hour needs at least half an hour', () => {
  assert.equal(costPerHour(60, 20), null);
  assert.equal(costPerHour(60, 120), 30);
});

test('stats: trial stats average only rated, finished days', () => {
  const trial: Trial = {
    id: 't',
    hobbyId: 'sketching',
    startedAt: '2026-12-01',
    length: 7,
    gear: {},
    status: 'active',
    days: {
      '1': { done: true, minutes: 20, enjoyment: 4, note: '', completedAt: '2026-12-01' },
      '2': { done: true, minutes: 30, enjoyment: 2, note: '', completedAt: '2026-12-02' },
      '3': { done: false, minutes: 10, enjoyment: 5, note: '', completedAt: null },
    },
  };
  const s = trialStats(trial);
  assert.equal(s.doneDays, 2);
  assert.equal(s.minutes, 50);
  assert.equal(s.enjoyment, 3);
  assert.deepEqual(s.series, [4, 2]);
});

test('verdict: strong answers suggest keeping, weak ones dropping, few days wait', () => {
  assert.equal(suggest({ lookForward: 5, flow: 5, again: 5, enjoyment: 4.5, doneDays: 7 }).decision, 'keep');
  assert.equal(suggest({ lookForward: 1, flow: 1, again: 1, enjoyment: 1.5, doneDays: 7 }).decision, 'drop');
  assert.equal(suggest({ lookForward: 5, flow: 5, again: 5, enjoyment: 5, doneDays: 2 }).decision, 'extend');
  const mid = suggest({ lookForward: 3, flow: 3, again: 3, enjoyment: 3, doneDays: 6 });
  assert.equal(mid.decision, 'extend');
});

test('calendar export: one event per plan day, folded lines, CRLF', () => {
  const hobby = HOBBIES[0];
  assert.ok(hobby);
  const trial: Trial = { id: 'abc', hobbyId: hobby.id, startedAt: '2026-12-20', length: 7, gear: {}, days: {}, status: 'active' };
  const ics = buildICS(hobby, trial, '07:30');
  assert.equal(ics.match(/BEGIN:VEVENT/g)?.length, 7);
  assert.ok(ics.includes('DTSTART:20261220T073000'));
  assert.ok(ics.includes('DTSTART:20261226T073000'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  for (const line of ics.split('\r\n')) assert.ok(line.length <= 75, `line too long: ${line.length}`);
});

test('money: tidy rounding and currency formatting', () => {
  const usd = { ...defaultState().settings, currency: 'USD' as const, rate: 1 };
  assert.equal(formatMoney(18, usd), '$18');
  assert.equal(formatMoney(87, usd), '$85');
  const inr = { ...usd, currency: 'INR' as const, rate: DEFAULT_RATES.INR };
  assert.ok(formatMoney(10, inr).includes('850'));
});

test('state: parser repairs partial data and rejects other JSON', () => {
  assert.equal(parseState({ hello: 'world' }), null);
  assert.equal(parseState(null), null);
  const repaired = parseState({
    v: 1,
    settings: { currency: 'EUR', rate: -3, theme: 'purple', reminderTime: 'noon' },
    saved: ['guitar', 7],
    trials: [{ id: 'x', hobbyId: 'guitar', startedAt: '2026-12-01', gear: { guitar: 'rent', capo: 'teleport' }, days: { '1': { done: true } } }, { nope: true }],
    hobbies: [{ hobbyId: 'guitar', sessions: [{ id: 's', date: '2026-12-02', minutes: 20 }, { id: 'bad', date: 'yesterday' }] }],
  });
  assert.ok(repaired);
  assert.equal(repaired.settings.currency, 'EUR');
  assert.equal(repaired.settings.rate, DEFAULT_RATES.EUR);
  assert.equal(repaired.settings.theme, 'system');
  assert.equal(repaired.settings.reminderTime, '08:00');
  assert.deepEqual(repaired.saved, ['guitar']);
  assert.equal(repaired.trials.length, 1);
  assert.deepEqual(repaired.trials[0]?.gear, { guitar: 'rent' });
  assert.equal(repaired.trials[0]?.days['1']?.done, true);
  assert.equal(repaired.hobbies[0]?.sessions.length, 1);
});

test('every hobby has a scene and every gear item has a drawing', () => {
  for (const hobby of HOBBIES) {
    assert.ok(SCENE_IDS.includes(hobby.id), `no scene for ${hobby.id}`);
    for (const item of hobby.gear) {
      const key = gearArtKey(hobby.id, item.id);
      assert.ok(key !== undefined && key in OBJECTS, `no drawing for ${hobby.id}/${item.id}`);
    }
  }
});

test('drawings are well formed', () => {
  for (const [key, markup] of Object.entries(OBJECTS)) {
    assert.ok(markup.length > 80, `${key} is empty`);
    assert.ok(!/NaN|undefined|null/.test(markup), `${key} has a bad number in it`);
    const opens = (markup.match(/<g[ >]/g) ?? []).length;
    const closes = (markup.match(/<\/g>/g) ?? []).length;
    assert.equal(opens, closes, `${key} has unbalanced groups`);
  }
});

console.log(`${passed} checks passed`);
