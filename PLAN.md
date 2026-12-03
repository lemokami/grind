# Grind: Spaced-Repetition Interview Prep

> This is the source of truth for what we're building and why. If context is lost, start here.
> Last updated: 2026-12-02. **Status: v1 live at https://grind.jess.win (Cloudflare Workers; the old https://grind-reps.jesswinw.workers.dev still works). Code: https://github.com/lemokami/grind (public).**

---

## 1. Vision

Grind is a personal, offline-first web app for **daily interview practice** using **spaced repetition**
(the technique Anki uses). You solve a question today and rate how hard it was. The app then decides
when you see it again: hard ones come back soon, easy ones drift out to weeks.

| Track | Source | In the app |
|---|---|---|
| DSA | LeetCode: Blind 75, NeetCode 150, good easies, curated mediums and hards | 225 |
| Frontend / UI | GreatFrontEnd UI coding, FE system design, CSS/HTML quiz, React hooks | 88 |
| JavaScript | GreatFrontEnd JS functions and JS quiz | 99 |
| Backend | Hello Interview key technologies + backend patterns, LeetCode concurrency, CodeCrafters build-your-own projects | 37 |
| SQL | LeetCode Top SQL 50 + DataLemur (free questions) | 104 |
| System Design (HLD) | Hello Interview core concepts + problem breakdowns | 41 |
| Low-Level Design | Hello Interview LLD + awesome-low-level-design + 5 of our own concurrency prompts | 43 |

**637 questions in total, in 22 question sets.** Your **level** (**Junior / Senior / Staff**) pre-selects sets; you can switch any set on or off (onboarding step and Settings → Your plan).

All data lives **in the browser** (IndexedDB). There are no accounts and no server. The app reminds you to
**download a backup** every 3, 5 or 7 days.

### Non-goals (v1)
- No accounts or cloud sync.
- No built-in code editor. You solve on the source site, then come back and rate.
- **No copying question text.** The app stores only metadata: title, link, difficulty, tags, premium flag.

---

## 2. Core user flow

1. **First open:** pick a level, tracks, new questions per day (default 3), backup interval, and whether to hide premium questions.
2. **Today:** due reviews (oldest first) plus today's new questions, rotated across tracks.
3. Click a question to open the review panel. **Open question** (key `O`) opens the source in a new tab and starts a timer.
4. **Rate it:** Again / Hard / Good / Easy (keys `1`–`4`). Each button shows when you'll see the question next.
   - Ticking "I looked at the solution" caps the rating at Hard.
   - Notes stay with the question. You can also add a one-off note for each attempt.
5. A banner appears every N days: **"Time to back up"** → downloads `grind-backup-YYYY-MM-DD.json`.

### What counts as "solving" (decided)
- **DSA / SQL / JS / UI:** re-solve **fully** from scratch every time. There is no "recall only" mode.
- **System design / LLD:** spend 30–45 minutes sketching the design yourself, then read the breakdown, then rate how close you were.

---

## 3. Spaced repetition

- **FSRS-7** via `ts-fsrs` v6 (`DefaultScheduler`, wrapped in `src/srs/scheduler.ts`).
- Tuned for interview questions, not flashcards:
  - `enableShortTerm: false`: no "see it again in 10 minutes" steps.
  - Due dates snap to local midnight and are **at least 1 day** out.
  - Target recall **90%** (adjustable to 85% or 93%). The **max gap is 60 days** (adjustable from 30 to 180).
- What a brand-new question gets: Again → 1d, Hard → 1d, Good → 5d, Easy → ~54d. Repeated Goods: 5d → ~26d → 60d.
- Every rating is stored as a review row, so schedules can be recomputed later if the algorithm changes.
- "Mastered" means the current interval is 21 days or more.

---

## 4. Levels and question sets

Questions are grouped into **22 sets** (`src/data/sets.ts`). A level only decides which sets start switched on:

| Track | Junior | Senior | Staff |
|---|---|---|---|
| DSA | Blind 75, good easies | Blind 75, NeetCode 150, curated mediums | Senior + curated hards |
| Frontend | GFE 75 UI & browser | + more UI coding, FE system design | same as Senior |
| JavaScript | GFE 75 JavaScript | + more JS utilities, hard JS | same as Senior |
| Backend | Key technologies, concurrency | + backend patterns | same as Senior |
| SQL | LeetCode SQL 50 | + DataLemur | same as Senior |
| System design | Core concepts & starter breakdowns | + all problem breakdowns | same as Senior |
| LLD | Classic OOD | + bigger designs, concurrent designs | same as Senior |

**Decided:** levels only change the LeetCode sets between Senior and Staff; every other track is fully on for both. CodeCrafters projects are optional (never pre-selected). Anyone can add or drop sets, e.g. a senior who wants the junior frontend basics. Switching a set off pauses its reviews; progress is kept.

You can also hide any single question, or add your own (custom questions are always in your plan and are introduced first).

---

## 5. Content & how it was sourced

The seed data lives in `src/data/*.ts`. Progress is keyed by question `id`, so editing the seeds never breaks saved progress.

- **LeetCode** (`dsa.ts`, `sql.ts`): all 275 slugs were checked against LeetCode's live catalog on 2026-12-02. Every slug exists, every difficulty matches, and the premium flags match (7 premium questions, all marked).
- **GreatFrontEnd** (`greatfrontend.ts`): taken from greatfrontend.com's question listings, including real difficulty, access tier and importance. It includes all of GFE 75 except 2 entries the site didn't list (73 of 75), plus every high- or medium-importance, free or hard question.
- **Hello Interview** (`design.ts`): the 32 system design breakdowns with the site's own Easy/Medium/Hard labels, 9 core concepts, and 9 LLD breakdowns. The URLs return 200.
- **DataLemur** (`sql.ts`): 54 free SQL questions with the site's difficulty labels.
- **LLD repo:** `ashishps1/awesome-low-level-design/problems/*.md`.

To refresh the content, re-pull the lists, edit the TS files, and bump `SEED_VERSION` in `src/data/index.ts`.

---

## 6. Storage & backup

- **Dexie / IndexedDB** database `grind`, with these tables:
  - `cards`: `questionId`, the FSRS card, `due`, `introducedAt`, `lastReviewedAt`, `reviews`, `notes`
  - `reviews`: `++id`, `questionId`, `rating`, `reviewedAt`, `durationSec`, `usedSolution`, `note`
  - `customQuestions`: user-added questions
  - `kv`: `settings`
- `navigator.storage.persist()` is requested on onboarding. Its status is shown in Settings.
- **Export:** JSON with `app: "grind"`, `schemaVersion: 1`, and all tables.
- **Import:** validated with zod. **Merge** keeps the most recently reviewed card for each question and de-duplicates reviews. **Replace** wipes everything first (asks you to confirm).
- **Reminder:** shown once there's at least one review and `now - (lastBackupAt ?? createdAt) ≥ interval`. "Remind me tomorrow" snoozes it.

---

## 7. Screens

Today · Browse (filters: track, level, list, status, search; actions: start/review now, hide, reset, delete custom) · Stats (streak, 26-week heatmap, 14-day load, per-track and per-list progress) · Settings (level, tracks, load, retention, backup/restore, reset everything).
Design inspiration: [Edu.ai · AI Co-Teacher for K-12 lesson planning](https://dribbble.com/shots/27746307-Edu-ai-AI-Co-Teacher-for-K-12-lesson-planning) by [Nizam](https://dribbble.com/Nizamudesign) on Dribbble (credited in the README, Settings and onboarding).

Light theme in a dashboard style (lime / violet / black on a lavender-gray canvas, Geist font). Works on mobile. The Today page has a sidebar, top bar with search (⌘K), stat cards, your queue (Today / This week / Up next), week at a glance, a focus suggestion based on Again/Hard ratings, and per-track progress.

---

## 8. Tech stack & running it

Vite 8 · React 19 · TypeScript · Tailwind v4 · React Router 8 (hash routing, so any static host works) · Dexie 4 · ts-fsrs 6 · zod 4 · date-fns 4 · Vitest + fake-indexeddb.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 21 tests: seeds, scheduler, queue, backup, stats
npm run build      # static site in dist/ (relative paths)
npm run deploy     # build + deploy to Cloudflare (wrangler deploy)
```

Code map: `src/types.ts` · `src/data/` (seeds) · `src/db/db.ts` · `src/srs/scheduler.ts` · `src/lib/{queue,backup,stats,actions,dates}.ts` · `src/pages/*` · `src/components/*`.

---

## 9. Tasks

### Done ✅
- [x] P0: Vite + React + TS + Tailwind + Vitest project
- [x] P1: types, Dexie DB, settings, persistent-storage request
- [x] P2: content for all 6 tracks (600 questions), levels assigned, links verified
- [x] P3: FSRS scheduler wrapper, interval preview, daily queue with global limit and track rotation (stable through the day)
- [x] P4: onboarding, Today, review panel (timer, notes, used-solution cap, keyboard shortcuts), Browse, Settings
- [x] P5: export / import (merge or replace) / reminder banner with snooze, plus round-trip tests
- [x] P6: streaks, heatmap, 14-day load, progress bars, dark mode, mobile layout
- [x] Custom questions (pulled forward from P7)

### Next
- [x] `git init` and a first commit
- [x] Deploy: Cloudflare Workers static assets (`grind-reps`, config in `wrangler.jsonc`), custom domain grind.jess.win. Redeploy with `npm run deploy`
- [x] Pinned top bar and sidebar: only page content scrolls
- [x] Public repo on GitHub (lemokami/grind); commits use the GitHub noreply email
- [x] Contribute links (sidebar, Settings, onboarding, empty search), CONTRIBUTING.md, issue + PR templates
- [x] Share metadata: Open Graph + Twitter card image (`npm run og` renders `public/og.png` with satori + resvg), app icons, web manifest, canonical, JSON-LD, robots.txt, sitemap.xml
- [x] Earlier Netlify deploy deleted (2026-12-02)
- [x] Motion pass (Emil Kowalski-style): press feedback on every control, staggered blur-in entrances, page transitions, sliding tab indicator, animated numbers, bottom-sheet review panel on mobile with faster exits, rating toasts, reduced-motion support
- [x] Question sets + Backend track: 22 sets pre-selected by level, editable in onboarding ("What to practise" step) and Settings; Questions page filters by plan / all / any set; sticky onboarding footer
- [x] NumberFlow (`@number-flow/react`) for rolling number transitions on dashboard, stats and onboarding
- [x] Onboarding UX pass: "Use recommended setup" shortcut, single Continue on the name step, labelled + accessible progress, focus moves to each new step, "what happens next" on the last step, recommended pace marked, stacked full-width buttons on phones
- [x] Layout audit at 375 / 768 / 1024 / 1280 / 1440 / 1920 px: no horizontal overflow or wrapped buttons; question titles wrap instead of truncating; filters on an even grid; stat cards and rating buttons aligned
- [x] Six-step onboarding (welcome → name → level → tracks → pace → ready) with directional slide transitions, Enter to continue, and a preview of your first questions
- [x] Redesign: dashboard layout (sidebar, top bar, stat cards, queue, week at a glance, focus suggestion, track progress); lime / violet / black palette, Geist font, light theme
- [ ] Try it for a week, then tune the defaults (new/day, retention, max interval)

### v2: smaller, personalised plans (feedback from friends, 2026-12-03)

**Problem:** 600+ questions is too many. Nobody should be told to grind all of them; a senior engineer shouldn't redo things they already know.

**Requests:**
1. **Calibration at onboarding**: show a short sample of questions and ask "easy / okay / hard / never seen" for each. Use the answers to skip or fast-track what they already know and build a smaller suggested list.
2. **Target companies**: pick companies you're interviewing at; weight or build the list from questions those companies ask. Show each company's logo.
3. **AI-assisted coding section**: industry-style AI coding interview problems people can practise with an AI assistant on their own machine.
4. **Source icons**: external links show the LeetCode / GreatFrontEnd / Hello Interview icon.
5. _(The request message was cut off after this point; waiting for the rest.)_

**Proposed design (to confirm):**
- *Calibration:* ~2 representative questions per set in the user's plan (about 20–30 taps, skippable). "Easy" on a set's sample marks that set as known: its questions are scheduled far out (or hidden), not introduced daily. "Hard" or "never seen" keeps the set and pulls those questions forward. Result: a "Suggested plan" of roughly 100–150 questions instead of 600, with the full bank still browsable.
- *Companies:* new `companies` field on questions plus a company picker step; questions tagged for chosen companies are introduced first and get a "Asked at Google · Meta" badge. Logos from Simple Icons (CC0 SVGs) where available, a lettered tile otherwise.
- *AI coding:* a new track with multi-file "build/extend this feature with an AI assistant" exercises, rated on outcome and on how well you steered the AI.
- *Source icons:* small brand marks next to the Open question button and in rows.

**Open questions:**
- Where company-question data comes from (LeetCode's company tags are Premium-only; community GitHub lists are scraped from it).
- Which sources to use for AI coding questions.

### Later / nice-to-have
- [ ] PWA install + offline (vite-plugin-pwa)
- [ ] "Save backup to the same file" using the File System Access API (Chrome)
- [ ] Mock-interview mode: a timed random mix of due and mastered questions
- [ ] Optional cloud sync (e.g. Supabase), only if local-only becomes painful
- [ ] Code-split the bundle (about 590 KB unminified JS; fine for now)

---

## 10. Decision log

| Date | Decision | Reason |
|---|---|---|
| 2026-12-02 | Local-only (IndexedDB) + JSON backup reminders | No backend, private, free |
| 2026-12-02 | FSRS-7 via `ts-fsrs`, 4 ratings, at least 1 day, 60-day cap, 90% retention | Modern SRS tuned for long-form questions |
| 2026-12-02 | Store question metadata and links only | Avoid copying copyrighted or paid content |
| 2026-12-02 | 3 levels: Junior / Senior / Staff | User decision (no Mid) |
| 2026-12-02 | SD/LLD: design yourself for 30–45 min, then read the breakdown, then rate | User decision |
| 2026-12-02 | One global daily new limit, rotated across tracks | User decision |
| 2026-12-02 | Include premium questions, marked, with a hide setting | User decision |
| 2026-12-02 | DSA reviews mean a full re-solve, no "recall only" | User decision |
| 2026-12-02 | "Used solution" caps the rating at Hard | Keeps the schedule honest |
| 2026-12-02 | Hash routing + relative base | Deploys to any static host with no config |
| 2026-12-02 | Level pre-selects question sets; users can change any set; Senior vs Staff differ only in LeetCode sets | User request |
| 2026-12-02 | Add a Backend track (HI deep dives + patterns, LeetCode concurrency, CodeCrafters) | User request |
| 2026-12-02 | Redesign to a light dashboard look from a reference screenshot; drop dark mode | User request |
| 2026-12-02 | Host on Cloudflare Workers static assets (not classic Pages) | User asked for Cloudflare; Workers is Cloudflare's current static-hosting path |
