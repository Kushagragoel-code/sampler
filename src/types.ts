/** How a piece of gear is obtained during a trial. */
export type Acquire = 'borrow' | 'rent' | 'used' | 'new' | 'skip';

export type Category = 'Creative' | 'Craft' | 'Movement' | 'Mind' | 'Kitchen' | 'Outdoors';
export type Setting = 'indoor' | 'outdoor' | 'either';
export type Social = 'solo' | 'social' | 'either';
export type Mode = 'hands' | 'body' | 'mind';

export interface GearItem {
  id: string;
  name: string;
  /** One line on what it is for and what to look for. */
  note: string;
  /** Needed during the 7 days. Non-essential items are listed as "wait and see". */
  essential: boolean;
  /** Prices are rough US dollar estimates. The app converts for display. */
  newPrice: number;
  usedPrice: number | null;
  /** Weekly rental cost, when renting is realistic. */
  rentPerWeek: number | null;
  /** Where to borrow it from, or what to use instead for the first week. */
  borrowTip: string | null;
}

export interface PlanDay {
  title: string;
  task: string;
  minutes: number;
  tip: string;
}

export interface Hobby {
  id: string;
  name: string;
  tagline: string;
  blurb: string;
  category: Category;
  setting: Setting;
  social: Social;
  mode: Mode;
  messy: boolean;
  /** 1 gentle, 2 steady, 3 demanding in the first week. */
  difficulty: 1 | 2 | 3;
  minutesPerDay: number;
  /** Typical monthly spend once you carry on, in US dollars. */
  monthlyCost: number;
  plan: PlanDay[];
  gear: GearItem[];
  loveIf: string[];
  skipIf: string[];
  /** Cheap or free places to try it before buying anything. */
  tryFree: string[];
  milestones: string[];
}

export interface DayEntry {
  done: boolean;
  minutes: number;
  enjoyment: number;
  note: string;
  completedAt: string | null;
  /** For open practice days (8 to 14): which plan day to repeat. */
  revisit?: number;
}

export type Decision = 'keep' | 'extend' | 'park' | 'drop';

export interface Verdict {
  decision: Decision;
  lookForward: number;
  flow: number;
  again: number;
  decidedAt: string;
}

export interface Trial {
  id: string;
  hobbyId: string;
  startedAt: string;
  length: 7 | 14;
  gear: Record<string, Acquire>;
  days: Record<string, DayEntry>;
  status: 'active' | 'done' | 'dropped';
  verdict?: Verdict;
}

export interface Session {
  id: string;
  date: string;
  minutes: number;
  enjoyment: number;
  note: string;
}

export interface SpendEntry {
  id: string;
  date: string;
  label: string;
  /** Always stored in US dollars. */
  amountUsd: number;
  kind: Acquire | 'class' | 'supplies';
}

export interface AdoptedHobby {
  hobbyId: string;
  since: string;
  trialId: string | null;
  goal: string;
  sessions: Session[];
  spend: SpendEntry[];
}

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR';
export type ThemeChoice = 'light' | 'dark' | 'system';

export interface Settings {
  currency: CurrencyCode;
  /** Units of the chosen currency per one US dollar. */
  rate: number;
  theme: ThemeChoice;
  reminderTime: string;
}

export interface AppState {
  v: 1;
  settings: Settings;
  saved: string[];
  /** Unfinished kit choices made before a trial is started. */
  drafts: Record<string, Record<string, Acquire>>;
  trials: Trial[];
  hobbies: AdoptedHobby[];
  quiz: Record<string, string> | null;
}
