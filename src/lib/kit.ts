import type { Acquire, GearItem, Hobby } from '../types';

export const ACQUIRE_LABEL: Record<Acquire, string> = {
  borrow: 'Borrow or own',
  rent: 'Rent',
  used: 'Buy used',
  new: 'Buy new',
  skip: 'Skip',
};

export const ACQUIRE_ORDER: Acquire[] = ['borrow', 'rent', 'used', 'new', 'skip'];

/** Which ways of getting an item make sense for it. */
export function availableMethods(item: GearItem): Acquire[] {
  const methods: Acquire[] = ['borrow'];
  if (item.rentPerWeek !== null) methods.push('rent');
  if (item.usedPrice !== null) methods.push('used');
  if (item.newPrice > 0) methods.push('new');
  methods.push('skip');
  return methods;
}

/** Cost in US dollars of getting an item a given way, for a number of weeks. */
export function priceFor(item: GearItem, how: Acquire, weeks = 1): number {
  switch (how) {
    case 'borrow':
    case 'skip':
      return 0;
    case 'rent':
      return (item.rentPerWeek ?? 0) * weeks;
    case 'used':
      return item.usedPrice ?? item.newPrice;
    case 'new':
      return item.newPrice;
  }
}

/** The cheapest paid way to get an item, used when nothing has been chosen yet. */
export function defaultMethod(item: GearItem): Acquire {
  if (!item.essential) return 'skip';
  if (item.newPrice === 0) return 'borrow';
  // Small items with a free stand-in are not worth buying for a one-week trial.
  if (item.borrowTip && item.newPrice <= 12) return 'borrow';
  const options: { how: Acquire; cost: number }[] = [{ how: 'new', cost: item.newPrice }];
  if (item.usedPrice !== null) options.push({ how: 'used', cost: item.usedPrice });
  if (item.rentPerWeek !== null) options.push({ how: 'rent', cost: item.rentPerWeek });
  options.sort((a, b) => a.cost - b.cost);
  return options[0]?.how ?? 'new';
}

export function defaultChoices(hobby: Hobby): Record<string, Acquire> {
  const out: Record<string, Acquire> = {};
  for (const item of hobby.gear) out[item.id] = defaultMethod(item);
  return out;
}

/** Fill in any items missing from a saved set of choices. */
export function completeChoices(hobby: Hobby, saved: Record<string, Acquire> | undefined): Record<string, Acquire> {
  const base = defaultChoices(hobby);
  if (!saved) return base;
  for (const item of hobby.gear) {
    const chosen = saved[item.id];
    if (chosen && availableMethods(item).includes(chosen)) base[item.id] = chosen;
  }
  return base;
}

export interface KitSummary {
  /** Cost of the plan the person has chosen. */
  planned: number;
  /** Cost of buying every essential item brand new. */
  baseline: number;
  saved: number;
  /** Money that might come back by reselling things bought, at a typical 50% of price. */
  resaleHope: number;
  items: { item: GearItem; how: Acquire; cost: number }[];
}

export function summarise(hobby: Hobby, choices: Record<string, Acquire>, weeks = 1): KitSummary {
  const items = hobby.gear.map((item) => {
    const how = choices[item.id] ?? defaultMethod(item);
    return { item, how, cost: priceFor(item, how, weeks) };
  });
  const planned = items.reduce((sum, row) => sum + row.cost, 0);
  const baseline = hobby.gear.filter((g) => g.essential).reduce((sum, g) => sum + g.newPrice, 0);
  const resaleHope = items
    .filter((row) => row.how === 'new' || row.how === 'used')
    .reduce((sum, row) => sum + row.cost * 0.5, 0);
  return { planned, baseline, saved: Math.max(0, baseline - planned), resaleHope, items };
}

/** Cheapest realistic kit, used for sorting and the "kit from" label. */
export function cheapestKit(hobby: Hobby): number {
  return summarise(hobby, defaultChoices(hobby)).planned;
}

/** Items to hold off buying until after the verdict. */
export function waitItems(hobby: Hobby): GearItem[] {
  return hobby.gear.filter((g) => !g.essential);
}
