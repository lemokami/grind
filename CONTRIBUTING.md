# Contributing to Grind

Thanks for helping make Grind better. The easiest ways to help:

- **Suggest a question or list**: [open a question suggestion](https://github.com/lemokami/grind/issues/new?template=question.yml)
- **Report a bug or broken link**: [open a bug report](https://github.com/lemokami/grind/issues/new?template=bug.yml)
- **Send a pull request**: fixes, new questions, UI polish

## Running it locally

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # must pass before a PR
npm run build    # type-checks and builds
```

## Adding or changing questions

Questions live in `src/data/` as plain TypeScript, one file per source:

| File | What's in it |
|---|---|
| `dsa.ts` | LeetCode: Blind 75, NeetCode 150, good easies, curated mediums/hards |
| `greatfrontend.ts` | GreatFrontEnd UI, JavaScript, quiz and front-end system design |
| `backend.ts` | Hello Interview deep dives and patterns, LeetCode concurrency, CodeCrafters |
| `sql.ts` | LeetCode SQL 50, DataLemur |
| `design.ts` | Hello Interview system design and LLD, classic OOD problems |
| `sets.ts` | The question sets and which levels pre-select them |

Rules for new questions:

1. **Link, don't copy.** Store the title and a link only. Never paste problem statements from LeetCode, GreatFrontEnd, Hello Interview or anywhere else.
2. **Check the link opens the right page** and the difficulty matches the source.
3. **Keep ids stable.** Progress is stored by question `id`, so never rename an existing id.
4. **Mark paid content** with `premium: true`.
5. Make sure the question lands in the right set (`setOf` in `src/data/sets.ts`); the tests check every question has one.
6. Bump `SEED_VERSION` in `src/data/index.ts` when you change the question bank.

## Code style

- TypeScript + React + Tailwind v4. Match the surrounding code.
- Animations: short, ease-out, respect `prefers-reduced-motion` (see `src/index.css`).
- Check your change on a phone-width screen as well as desktop.
- Plain commit messages that say what changed and why.

## Design

The visual style is inspired by [Edu.ai · AI Co-Teacher for K-12 lesson planning](https://dribbble.com/shots/27746307-Edu-ai-AI-Co-Teacher-for-K-12-lesson-planning) by [Nizam](https://dribbble.com/Nizamudesign) on Dribbble.
