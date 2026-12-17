export interface RentBuyInput {
  priceNew: number;
  priceUsed: number | null;
  rentPerWeek: number;
  weeks: number;
  /** Share of the price you expect to get back when you resell, 0 to 1. */
  resale: number;
}

export type RentBuyChoice = 'rent' | 'used' | 'new';

export interface RentBuyResult {
  rent: number;
  buyNew: number;
  buyUsed: number | null;
  cheapest: RentBuyChoice;
  /** Weeks of use after which buying beats renting. Null when it never does. */
  breakEvenNew: number | null;
  breakEvenUsed: number | null;
}

function breakEven(price: number, resale: number, rentPerWeek: number): number | null {
  const net = price * (1 - resale);
  if (rentPerWeek <= 0) return null;
  if (net <= 0) return 1;
  return Math.max(1, Math.ceil(net / rentPerWeek));
}

export function compareRentBuy(input: RentBuyInput): RentBuyResult {
  const weeks = Math.max(0, input.weeks);
  const resale = Math.min(0.95, Math.max(0, input.resale));
  const rent = input.rentPerWeek * weeks;
  const buyNew = input.priceNew * (1 - resale);
  const buyUsed = input.priceUsed === null ? null : input.priceUsed * (1 - resale);

  let cheapest: RentBuyChoice = 'rent';
  let best = rent;
  if (buyNew < best) {
    cheapest = 'new';
    best = buyNew;
  }
  if (buyUsed !== null && buyUsed < best) {
    cheapest = 'used';
    best = buyUsed;
  }

  return {
    rent,
    buyNew,
    buyUsed,
    cheapest,
    breakEvenNew: breakEven(input.priceNew, resale, input.rentPerWeek),
    breakEvenUsed: input.priceUsed === null ? null : breakEven(input.priceUsed, resale, input.rentPerWeek),
  };
}

/** Plain-language advice for the result. Amounts are formatted by the caller. */
export function adviceFor(result: RentBuyResult, weeks: number): string {
  const be = result.breakEvenUsed ?? result.breakEvenNew;
  if (result.cheapest === 'rent') {
    if (be === null) return 'Renting is the cheaper way to go. Buying only pays off if you use it for a very long time.';
    return `Renting wins for the next ${Math.max(1, be - 1)} weeks or so. Buy once you are sure you will keep going past week ${be}.`;
  }
  if (result.cheapest === 'used') {
    return `Buying used is cheapest at ${weeks} weeks of use. Resell it later and most of the money comes back.`;
  }
  return `At ${weeks} weeks of use, buying new works out cheapest. Be sure of the habit first.`;
}
