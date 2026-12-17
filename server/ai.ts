import { GoogleGenAI } from '@google/genai';
import { HOBBIES, getHobby } from '../src/data/hobbies';
import { cheapestKit } from '../src/lib/kit';
import type { Hobby } from '../src/types';
import { config } from './env';
import { count, db } from './db';

const client = config.geminiKey ? new GoogleGenAI({ apiKey: config.geminiKey }) : null;

export function aiEnabled(): boolean {
  return client !== null;
}

/* ---------- Daily allowance per account ---------- */

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function aiRemaining(userId: string): number {
  const row = db.prepare('SELECT count FROM ai_usage WHERE user_id = ? AND day = ?').get(userId, today());
  return Math.max(0, config.aiDailyLimit - count(row, 'count'));
}

/** Uses one request from today's allowance. False when it is used up. */
export function takeAiCredit(userId: string): boolean {
  if (aiRemaining(userId) <= 0) return false;
  db.prepare(
    'INSERT INTO ai_usage (user_id, day, count) VALUES (?, ?, 1) ON CONFLICT(user_id, day) DO UPDATE SET count = count + 1',
  ).run(userId, today());
  return true;
}

/* ---------- One call to Gemini that must come back as JSON ---------- */

export class AiError extends Error {
  constructor(
    message: string,
    readonly status: 502 | 503 | 504,
  ) {
    super(message);
  }
}

const BASE_RULES = [
  'You are the guide inside Sampler, an app where people try a hobby for seven days before buying gear.',
  'Write in plain, warm, direct English. Short sentences. No hype, no emojis, no pep talks, no guilt.',
  'Respect the user: never patronise. Skipping days is fine. Dropping a hobby is a good result.',
  'Favour borrowing, renting and buying used over buying new. Never invent exact prices, shop names or links.',
  'Only discuss hobbies, practice, gear and motivation. If asked about anything else, steer back politely.',
  'Never give medical, legal or financial advice; for injuries or pain, say to stop and see a professional.',
].join('\n');

async function askJson(task: string, prompt: string, schema: object): Promise<unknown> {
  if (!client) throw new AiError('AI is not set up on this server.', 503);
  let raw: string | undefined;
  try {
    const response = await client.models.generateContent({
      model: config.geminiModel,
      contents: prompt,
      config: {
        systemInstruction: `${BASE_RULES}\n\n${task}`,
        responseMimeType: 'application/json',
        responseJsonSchema: schema,
        temperature: 0.6,
        maxOutputTokens: 1200,
        abortSignal: AbortSignal.timeout(25_000),
      },
    });
    raw = response.text;
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'TimeoutError' || name === 'AbortError') throw new AiError('The AI took too long. Try again.', 504);
    console.error('[ai] Gemini request failed:', err instanceof Error ? err.message : err);
    throw new AiError('The AI could not answer just now. Try again in a minute.', 502);
  }
  try {
    return JSON.parse(raw ?? '');
  } catch {
    throw new AiError('The AI gave an answer we could not read. Try again.', 502);
  }
}

/* ---------- Small checks on what the model returns ---------- */

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function bad(): never {
  throw new AiError('The AI gave an incomplete answer. Try again.', 502);
}

/* ---------- The catalogue the model chooses from ---------- */

function describe(hobby: Hobby): string {
  return [
    `id: ${hobby.id}`,
    `name: ${hobby.name} (${hobby.category}, ${hobby.setting}, ${hobby.social})`,
    `about: ${hobby.tagline}`,
    `time: ${hobby.minutesPerDay} min a day; effort ${hobby.difficulty}/3; ${hobby.messy ? 'messy' : 'tidy'}`,
    `week-one kit from about $${Math.round(cheapestKit(hobby))}; about $${hobby.monthlyCost}/month after`,
    `love it if: ${hobby.loveIf.join('; ')}`,
    `skip it if: ${hobby.skipIf.join('; ')}`,
  ].join('\n');
}

const CATALOGUE = HOBBIES.map(describe).join('\n\n');
const HOBBY_IDS = HOBBIES.map((h) => h.id);

/* ---------- 1. Match: hobbies from the user's own words ---------- */

export interface MatchPick {
  hobbyId: string;
  reason: string;
  firstStep: string;
}

export async function matchFromWords(words: string): Promise<{ picks: MatchPick[]; note: string }> {
  const schema = {
    type: 'object',
    properties: {
      picks: {
        type: 'array',
        minItems: 3,
        maxItems: 3,
        items: {
          type: 'object',
          properties: {
            hobbyId: { type: 'string', enum: HOBBY_IDS },
            reason: { type: 'string', description: 'One or two sentences tying this hobby to what the person said.' },
            firstStep: { type: 'string', description: 'One concrete thing to do on day one, under 20 words.' },
          },
          required: ['hobbyId', 'reason', 'firstStep'],
        },
      },
      note: { type: 'string', description: 'One sentence of honest advice for this person, or empty.' },
    },
    required: ['picks', 'note'],
  };
  const out = await askJson(
    'Pick the three hobbies from the catalogue that best fit the person. Best fit first. Use only ids from the catalogue. Base reasons on their own words; mention any real trade-off (time, cost, mess) briefly.',
    `Catalogue:\n\n${CATALOGUE}\n\nWhat the person says about themselves:\n"""${words}"""`,
    schema,
  );
  if (!isObj(out) || !Array.isArray(out.picks)) bad();
  const seen = new Set<string>();
  const picks = out.picks.flatMap((p): MatchPick[] => {
    if (!isObj(p)) return [];
    const hobbyId = str(p.hobbyId, 40);
    if (!getHobby(hobbyId) || seen.has(hobbyId)) return [];
    seen.add(hobbyId);
    return [{ hobbyId, reason: str(p.reason, 400), firstStep: str(p.firstStep, 200) }];
  });
  if (picks.length === 0) bad();
  return { picks: picks.slice(0, 3), note: str(out.note, 300) };
}

/* ---------- 2. Coach: questions about today's task ---------- */

export interface PastDay {
  day: number;
  enjoyment: number;
  minutes: number;
  note: string;
}

export async function coachAnswer(hobby: Hobby, day: number, question: string, past: PastDay[]): Promise<{ answer: string; tryThis: string }> {
  const plan = hobby.plan[(day - 1) % hobby.plan.length];
  const gear = hobby.gear.map((g) => `${g.name}${g.essential ? '' : ' (optional)'}: ${g.note}${g.borrowTip ? ` Borrow tip: ${g.borrowTip}` : ''}`).join('\n');
  const history = past.length
    ? past.map((p) => `Day ${p.day}: ${p.minutes} min, enjoyed ${p.enjoyment || '?'}/5. ${p.note ? `Note: "${p.note}"` : ''}`).join('\n')
    : 'No earlier days logged.';
  const schema = {
    type: 'object',
    properties: {
      answer: { type: 'string', description: 'The answer, 2 to 5 short sentences, specific to today’s task.' },
      tryThis: { type: 'string', description: 'One small thing to try right now, under 25 words, or empty.' },
    },
    required: ['answer', 'tryThis'],
  };
  const out = await askJson(
    'You are a patient coach for a beginner in their first week of this hobby. Answer their question about today’s task using the plan, their gear and their notes. Keep it practical and doable in today’s time.',
    [
      `Hobby: ${hobby.name}`,
      `Today is day ${day}: ${plan ? `${plan.title}. Task: ${plan.task} (${plan.minutes} min). Tip: ${plan.tip}` : 'a free practice day.'}`,
      `Gear:\n${gear}`,
      `Their week so far:\n${history}`,
      `Their question:\n"""${question}"""`,
    ].join('\n\n'),
    schema,
  );
  if (!isObj(out)) bad();
  const answer = str(out.answer, 1200);
  if (!answer) bad();
  return { answer, tryThis: str(out.tryThis, 240) };
}

/* ---------- 3. Reflect: what the week says, for day seven ---------- */

export interface WeekDay {
  day: number;
  done: boolean;
  minutes: number;
  enjoyment: number;
  note: string;
}

export type Decision = 'keep' | 'extend' | 'park' | 'drop';

export async function reflectOnWeek(hobby: Hobby, days: WeekDay[]): Promise<{ summary: string; pattern: string; suggestion: Decision; why: string; nextStep: string }> {
  const log = days.map((d) => `Day ${d.day}: ${d.done ? `done, ${d.minutes} min, enjoyed ${d.enjoyment || '?'}/5` : 'not done'}${d.note ? `. Note: "${d.note}"` : ''}`).join('\n');
  const schema = {
    type: 'object',
    properties: {
      summary: { type: 'string', description: 'Two sentences on how the week went, in second person.' },
      pattern: { type: 'string', description: 'One thing their notes and ratings reveal that they may not have noticed.' },
      suggestion: { type: 'string', enum: ['keep', 'extend', 'park', 'drop'] },
      why: { type: 'string', description: 'One or two sentences on why, citing their own ratings or notes.' },
      nextStep: { type: 'string', description: 'One concrete next step that fits the suggestion, under 30 words.' },
    },
    required: ['summary', 'pattern', 'suggestion', 'why', 'nextStep'],
  };
  const out = await askJson(
    'Read this person’s trial week and reflect it back honestly. keep = carry on and maybe buy gear; extend = another week before deciding; park = good but not now; drop = not for them, which is a fine outcome. Weigh enjoyment and whether they looked forward to it above minutes logged. The person makes the final call.',
    `Hobby: ${hobby.name} (${hobby.minutesPerDay} min a day planned)\n\nTheir week:\n${log}`,
    schema,
  );
  if (!isObj(out)) bad();
  const s = out.suggestion;
  const suggestion: Decision = s === 'keep' || s === 'extend' || s === 'park' || s === 'drop' ? s : bad();
  const summary = str(out.summary, 600);
  if (!summary) bad();
  return { summary, pattern: str(out.pattern, 400), suggestion, why: str(out.why, 500), nextStep: str(out.nextStep, 240) };
}
