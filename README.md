# Sampler

Try a hobby for one week before it costs you a year.

Sampler gives you a seven-day plan for a hobby, shows you how to borrow, rent or buy used instead of buying new, asks three honest questions on day seven, and then (if you keep it) tracks sessions and the real cost per hour.

The app works on your device first (data in `localStorage`). A small Node server adds free accounts, saves each account's data so it follows you between devices, and runs three Gemini-powered features. Without the server, or without an account, everything except AI still works.

## Run it

```bash
npm install
cp .env.example .env   # then paste your Gemini key into .env (optional)
npm run dev            # site on http://localhost:5190, API on :5191
npm run check          # type-check, logic tests, server tests
npm run build          # production build into dist/
npm start              # production: one server for the API and the built site (PORT, default 5191)
```

Settings in `.env` (never commit it):

| Name | What |
|---|---|
| `GEMINI_API_KEY` | Key from Google AI Studio. Empty = AI switched off |
| `GEMINI_MODEL` | Default `gemini-3.8-flash` |
| `AI_DAILY_LIMIT` | AI answers per account per day, default 40 |
| `API_PORT` / `PORT` | API port in development / production |
| `DATA_DIR` | Where the SQLite database lives, default `data/` |

## Deploying

- **Vercel (static site):** import the repo and deploy; `vercel.json` sets the build. Vercel hosts only the site, so the build is told to skip the server (`__STATIC_HOST__` in `vite.config.ts`). Everything works and saves on the device; accounts, cloud saving and AI show a short note instead. All server code stays in the repo.
- **Full app (site, database, AI):** run `npm run build` then `npm start` on any host that runs Node 22.5+ and keeps a disk, such as Render with a persistent disk, Railway or a VPS. Set `GEMINI_API_KEY`, `DATA_DIR` (a path on that disk) and `NODE_ENV=production`.

## Backend

`server/` is a [Hono](https://hono.dev) app on Node with Node's built-in SQLite (no native modules).

- **Accounts**: email and password (scrypt hashed), 30-day sessions in an httpOnly cookie (only a hash of the token is stored), sign-in attempt limits, account deletion.
- **Sync**: `GET/PUT /api/state` stores the whole app state per account, validated with the same parser the browser uses (`src/lib/state.ts`). Each save carries a version; if another device saved first the server answers 409 with its copy, and the browser merges both (`mergeStates`) and saves again, so nothing is lost.
- **Safety**: the Gemini key stays on the server; changes must be JSON (blocks cross-site form posts); 1 MB body limit; AI needs an account and has a daily allowance.

## AI (Gemini)

All prompts and answer schemas are in `server/ai.ts`. Answers come back as JSON against a schema and are checked before use.

| Feature | Where | What it does |
|---|---|---|
| Match in your own words | Find a match | Describe yourself; Gemini picks three of the twelve hobbies, says why, and gives a day-one step |
| Ask the coach | Each trial day | Questions about today's task, answered with that day's plan, your gear and your notes so far |
| Read my week | Day seven | Reflects your ratings and notes back: summary, a pattern you missed, a keep/extend/park/drop suggestion and a next step. You still decide |

## What is in it

| Page | What it does |
|---|---|
| Browse | Twelve hobbies with search and filters for category, week-one kit cost and time per day |
| Find a match | Six questions, then your three best-fitting hobbies with reasons and cautions |
| Hobby | Seven-day plan, gear planner with a drawing of every item (borrow / rent / buy used / buy new / skip), running total against buying everything new |
| My trials | Day strip, a have-ready list of the gear you chose, session timer, rating and note per day, kit editor, calendar (.ics) export, optional second week |
| Verdict | Your own numbers and three reflective questions, a suggestion, then Keep / One more week / Park / Drop |
| Tracker | Session log, 16-week heatmap, hours per month, week streak, milestones, spend ledger and cost per hour |
| Rent vs buy | Break-even calculator with resale value, the borrow-to-buy ladder, and a table of every rentable item |
| Settings | Currency and rate, theme, reminder time, backup and restore |

## Layout

```
src/
  data/       hobby content (plans, gear, prices in US dollars)
  lib/        pure logic: kit pricing, rent-vs-buy, quiz scoring, stats, verdict, calendar export
  views/      one file per page, plus the shared kit planner
  art/        the illustrations: kit.ts (drawing helpers), objects/ (one drawing per gear item), scenes.ts (a scene per hobby)
  styles/     base (tokens), components, views
  store.ts    state and persistence (parsing and merging in lib/state.ts)
  account.ts  sign-in and cloud sync
  api.ts      calls to the server
server/
  app.ts      routes: accounts, sync, AI
  ai.ts       Gemini prompts and answer checks
  auth.ts     passwords, sessions
  db.ts       SQLite tables
  actions.ts  every change to state goes through here
tests/        logic checks, run with `npm test`
```

Prices are rough US dollar estimates converted at a rate you can change. They are a starting point, not a quote.

## Adding a hobby

Add an object to `src/data/hobbiesCreative.ts` or `src/data/hobbiesActive.ts`. `npm test` checks that it has seven plan days, unique gear ids, at least one essential item, and used prices that do not exceed new prices.

## Illustrations

Every picture is drawn in code, so there are no image files to load or license. Each gear item is a drawing in a 100 x 100 box (`src/art/objects/`), all sharing one ink outline and one colour palette from `src/art/kit.ts`. A hobby's scene (`src/art/scenes.ts`) arranges a few of those objects on a wall and table.

To see every drawing and scene at once, run the dev server and open `http://localhost:5190/dev/gallery.html`.

To give a new gear item a picture: add a drawing to a file in `src/art/objects/`, then map `hobby/gearId` to it in `src/art/index.ts`. `npm test` fails if any gear item has no drawing.
