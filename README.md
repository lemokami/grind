# Grind

Live: https://grind-reps.jesswinw.workers.dev (Cloudflare)

Daily interview reps with spaced repetition: DSA (LeetCode), frontend and JavaScript (GreatFrontEnd), backend (Hello Interview, LeetCode concurrency, CodeCrafters), SQL (LeetCode, DataLemur), system design and LLD (Hello Interview and more). Pick a level and the question sets you want.

You solve a question on its source site, come back and rate it (Again / Hard / Good / Easy), and Grind schedules the next review. Your progress is stored only in your browser, and the app reminds you to download a backup every few days.

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # static site in dist/
npm run deploy   # build + deploy to Cloudflare
```

See [PLAN.md](PLAN.md) for the full plan, the decisions made, and the task list.
