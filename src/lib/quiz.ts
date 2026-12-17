import type { Hobby } from '../types';
import { cheapestKit } from './kit';

export interface QuizOption {
  id: string;
  label: string;
  detail?: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  hint: string;
  options: QuizOption[];
}

export const QUESTIONS: QuizQuestion[] = [
  {
    id: 'time',
    prompt: 'How much time can you give on an ordinary day?',
    hint: 'Answer for a normal week. A hobby that fits beats one you admire.',
    options: [
      { id: 'short', label: 'About 15 minutes', detail: 'Squeezed in somewhere' },
      { id: 'medium', label: 'Around half an hour', detail: 'A proper slot' },
      { id: 'long', label: 'An hour or more', detail: 'I can protect the time' },
    ],
  },
  {
    id: 'budget',
    prompt: 'What would you spend to find out whether you like it?',
    hint: 'This is the trial week only. It is not a lifetime commitment.',
    options: [
      { id: 'tiny', label: 'Under $20', detail: 'As close to free as possible' },
      { id: 'modest', label: 'Up to $60', detail: 'A small kit is fine' },
      { id: 'open', label: 'Up to $150', detail: 'I will pay for the right thing' },
    ],
  },
  {
    id: 'place',
    prompt: 'Where do you want to be?',
    hint: '',
    options: [
      { id: 'indoor', label: 'Indoors', detail: 'Table, sofa or kitchen' },
      { id: 'outdoor', label: 'Outdoors', detail: 'Fresh air, please' },
      { id: 'either', label: 'No preference' },
    ],
  },
  {
    id: 'mode',
    prompt: 'What do you want to be using?',
    hint: 'Pick the one that sounds most appealing today.',
    options: [
      { id: 'hands', label: 'My hands', detail: 'Making something I can hold' },
      { id: 'body', label: 'My body', detail: 'Moving and getting tired' },
      { id: 'mind', label: 'My head', detail: 'Planning and puzzling' },
    ],
  },
  {
    id: 'social',
    prompt: 'Company or quiet?',
    hint: '',
    options: [
      { id: 'solo', label: 'On my own' },
      { id: 'social', label: 'With other people' },
      { id: 'either', label: 'Either is fine' },
    ],
  },
  {
    id: 'mess',
    prompt: 'How do you feel about mess?',
    hint: '',
    options: [
      { id: 'fine', label: 'Fine with it', detail: 'Paint, flour, soil' },
      { id: 'tidy', label: 'I would rather not' },
    ],
  },
];

export interface Match {
  hobby: Hobby;
  score: number;
  reasons: string[];
  cautions: string[];
}

/** Budget caps in US dollars. The quiz labels are built from these so they follow the chosen currency. */
export const BUDGET_CAP: Record<string, number> = { tiny: 20, modest: 60, open: 150 };

const usd = (n: number): string => '$' + String(Math.round(n));

export function scoreHobby(hobby: Hobby, answers: Record<string, string>, fmt: (usd: number) => string = usd): Match {
  let score = 50;
  const reasons: string[] = [];
  const cautions: string[] = [];

  const minutes = hobby.minutesPerDay;
  const time = answers.time;
  if (time === 'short') {
    if (minutes <= 20) {
      score += 14;
      reasons.push(`Fits a short day: about ${minutes} minutes`);
    } else if (minutes >= 40) {
      score -= 18;
      cautions.push(`Sessions run about ${minutes} minutes`);
    } else score -= 4;
  } else if (time === 'medium') {
    if (minutes >= 20 && minutes <= 35) {
      score += 14;
      reasons.push(`Sessions of about ${minutes} minutes suit you`);
    } else if (minutes > 45) {
      score -= 10;
      cautions.push(`Longer sessions, around ${minutes} minutes`);
    }
  } else if (time === 'long') {
    if (minutes >= 40) {
      score += 12;
      reasons.push('Gives you something to settle into');
    } else score -= 2;
  }

  const kit = cheapestKit(hobby);
  const budget = answers.budget;
  const cap = budget !== undefined ? (BUDGET_CAP[budget] ?? null) : null;
  if (cap !== null) {
    if (kit <= cap * 0.6) {
      score += 14;
      reasons.push(kit === 0 ? 'Costs nothing to start' : `Trial kit is roughly ${fmt(kit)}`);
    } else if (kit <= cap) {
      score += 6;
    } else {
      score -= 20;
      cautions.push(`The cheapest kit is about ${fmt(kit)}`);
    }
  }

  const place = answers.place;
  if (place && place !== 'either') {
    if (hobby.setting === place) {
      score += 10;
      reasons.push(place === 'indoor' ? 'Done indoors' : 'Done outdoors');
    } else if (hobby.setting !== 'either') {
      score -= 14;
      cautions.push(hobby.setting === 'indoor' ? 'Mostly indoors' : 'Mostly outdoors');
    }
  }

  const mode = answers.mode;
  if (mode) {
    if (hobby.mode === mode) {
      score += 16;
      reasons.push(mode === 'hands' ? 'Hands-on' : mode === 'body' ? 'Physical' : 'A mental workout');
    } else score -= 6;
  }

  const social = answers.social;
  if (social === 'solo') {
    if (hobby.social === 'solo') {
      score += 8;
      reasons.push('Easy to do alone');
    } else if (hobby.social === 'social') {
      score -= 8;
    }
  } else if (social === 'social') {
    if (hobby.social !== 'solo') {
      score += 8;
      reasons.push('Easy to share with others');
    } else {
      score -= 10;
      cautions.push('Mostly a solo pursuit');
    }
  }

  const mess = answers.mess;
  if (mess === 'tidy' && hobby.messy) {
    score -= 12;
    cautions.push('Can get messy');
  } else if (mess === 'fine' && hobby.messy) {
    score += 3;
  }

  return { hobby, score: Math.max(0, Math.min(100, score)), reasons, cautions };
}

export function rankHobbies(hobbies: readonly Hobby[], answers: Record<string, string>, fmt?: (usd: number) => string): Match[] {
  return hobbies.map((h) => scoreHobby(h, answers, fmt)).sort((a, b) => b.score - a.score || a.hobby.name.localeCompare(b.hobby.name));
}
