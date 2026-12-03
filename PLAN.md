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

**1,218 questions in total (661 curated + 557 company-only), in 27 question sets across 8 tracks.** Your **level** (**Junior / Senior / Staff**) pre-selects sets; you can switch any set on or off (onboarding step and Settings → Your plan).

All data lives **in the browser** (IndexedDB). There are no accounts and no server. The app reminds you to
**download a backup** every 3, 5 or 7 days.

### Non-goals (v1)
- No accounts or cloud sync.
- No built-in code editor. You solve on the source site, then come back and rate.
- **No copying question text.** The app stores only metadata: title, link, difficulty, tags, premium flag.

---

## 2. Core user flow

> Pace is now **weekly per track** (see §9 v2). The daily number below is historical.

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
Design inspiration: [Edu.ai · AI Co-Teacher for K-12 lesson planning](https://dribbble.com/shots/27746307-Edu-ai-AI-Co-Teacher-for-K-12-lesson-planning) by [Nizam](https://dribbble.com/Nizamudesign) on Dribbble (credited in the README, Settings and onboarding). Plan timeline: [Project Timeline](https://dribbble.com/shots/25349682-Project-Timeline) on Dribbble (credited on the Plan page).

Goal-based plan (Dec 2026): onboarding asks interview date, level, time a day and companies; the weekly pace is worked out from the time (about a third kept for reviews, tracks pause when time is short). The Plan page lays each track's question sets out over time; dragging a set changes when it opens, and only open sets give new questions. Any question can be skipped to tomorrow.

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

### v2: smaller, personalised plans (feedback from friends, 2026-12-03) ✅ shipped

**Problem:** 600+ questions is too many; a senior engineer shouldn't redo what they already know.

- [x] ~~Quick check onboarding step~~ replaced (2026-12-03, user feedback): new questions now have **Know it well** (back in ~2 months) and **Seen it, rusty** (back tomorrow) buttons in the question window. They schedule the question without using today's new slot, so the queue refills.
- [x] **Target companies**: 47 companies from the community list [liquidslr/leetcode-company-wise-problems](https://github.com/liquidslr/leetcode-company-wise-problems) (top 50 per company, last 6 months, falling back to all time; companies with fewer than 10 questions skipped). `npm run companies` refreshes `src/data/companies.json`. Picking companies adds their questions to the plan and puts the most-asked first. 557 company-only LeetCode questions join only through targets. Picker in onboarding and Settings; company filter on Questions; "Asked at" logos on rows and in the review window.
- [x] **Logos**: Simple Icons (CC0) where available; the other 11 companies use their site favicon (saved to `public/companies/` by `npm run companies`).
- [x] **AI-assisted coding track** (24): Hello Interview AI-coding fundamentals and 13 problem breakdowns, plus 5 of our own open-ended "work in a real repo with an AI" exercises (Senior+).
- [x] **Source icons**: LeetCode / GitHub / CodeCrafters (Simple Icons) and GreatFrontEnd / Hello Interview / DataLemur favicons on the Open button, rows and pills.
- [ ] The original request message was cut off after "lead codes icon should be there, that"; follow up on the rest.
- [ ] Plans can still be large for Senior + several companies (~500).
- [x] **Weekly plan per track** (replaces "N new a day"): each track has a weekly target (level defaults: Junior 17, Senior 18, Staff 17 a week; ~12h a week). Targets are spread across a Monday-start week with a per-track phase, so 2-a-week tracks don't share days and system design / LLD / AI lean to the weekend; no day gets more than its fair share (tested). The first week counts from the day you joined; missed days catch up at most ~2 extra per track per day; questions marked known don't count. Set in onboarding ("Set your weekly pace") and Settings → Weekly plan, with a live hours estimate. Dashboard shows "N of M new this week" per track. Code: `src/lib/weekly.ts`, `buildToday` in `src/lib/queue.ts`.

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
