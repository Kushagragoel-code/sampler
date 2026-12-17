import type { Decision } from '../types';

export interface VerdictInput {
  lookForward: number;
  flow: number;
  again: number;
  /** Average daily enjoyment across the trial, 1 to 5, or null if not rated. */
  enjoyment: number | null;
  doneDays: number;
}

export interface Suggestion {
  /** 0 to 100. A nudge, not a ruling. */
  score: number;
  decision: Decision;
  headline: string;
  detail: string;
}

function scale(n: number): number {
  return (Math.min(5, Math.max(1, n)) - 1) / 4;
}

export function suggest(input: VerdictInput): Suggestion {
  const parts = [scale(input.lookForward), scale(input.flow), scale(input.again)];
  if (input.enjoyment !== null) parts.push(scale(input.enjoyment));
  const score = Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 100);

  if (input.doneDays < 3) {
    return {
      score,
      decision: 'extend',
      headline: 'Too early to say',
      detail: `You have only done ${input.doneDays} ${input.doneDays === 1 ? 'day' : 'days'}. A second week would give you a fair answer.`,
    };
  }
  if (score >= 70) {
    return {
      score,
      decision: 'keep',
      headline: 'This one is worth keeping',
      detail: 'You looked forward to it, lost track of time, and want to do it again. That is the combination to look for.',
    };
  }
  if (score >= 50) {
    return {
      score,
      decision: 'extend',
      headline: 'Promising, but not settled',
      detail: 'Mixed signals are normal in week one. Another week often tips it one way or the other.',
    };
  }
  if (score >= 35) {
    return {
      score,
      decision: 'park',
      headline: 'Park it for now',
      detail: 'Nothing wrong with it. It may just not be the right time. Your notes will be here when you want to come back.',
    };
  }
  return {
    score,
    decision: 'drop',
    headline: 'This one is not for you',
    detail: 'That is a useful result, and it cost you a week, not a year. Try something else.',
  };
}

export const DECISION_LABEL: Record<Decision, string> = {
  keep: 'Keep it',
  extend: 'One more week',
  park: 'Park it',
  drop: 'Drop it',
};

export const DECISION_PAST: Record<Decision, string> = {
  keep: 'Kept',
  extend: 'Extended',
  park: 'Parked',
  drop: 'Dropped',
};
