# Grind

![Grind: interview prep that actually sticks](public/og.png)

Live: https://grind.jess.win · Code: https://github.com/lemokami/grind

Daily interview reps with spaced repetition: DSA (LeetCode), frontend and JavaScript (GreatFrontEnd), backend (Hello Interview, LeetCode concurrency, CodeCrafters), AI-assisted coding (Hello Interview), SQL (LeetCode, DataLemur), system design and LLD (Hello Interview and more). Pick a level, your target companies (47, with logos) and the question sets you want; a quick check at the start skips what you already know.

Company lists come from the community-maintained [liquidslr/leetcode-company-wise-problems](https://github.com/liquidslr/leetcode-company-wise-problems) (`npm run companies` to refresh). Logos from [Simple Icons](https://simpleicons.org).

You solve a question on its source site, come back and rate it (Again / Hard / Good / Easy), and Grind schedules the next review. Your progress is stored only in your browser, and the app reminds you to download a backup every few days.

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # static site in dist/
npm run deploy   # build + deploy to Cloudflare
npm run og       # regenerate the share image and app icons
npm run companies  # refresh company question lists
```

## Design inspiration

The visual design (dashboard layout, lime / violet / black palette, dashed stat cards) is inspired by [Edu.ai · AI Co-Teacher for K-12 lesson planning](https://dribbble.com/shots/27746307-Edu-ai-AI-Co-Teacher-for-K-12-lesson-planning) by [Nizam](https://dribbble.com/Nizamudesign) on Dribbble. Grind's layout and code are its own; the shot was a style reference. The Plan timeline is inspired by [Project Timeline](https://dribbble.com/shots/25349682-Project-Timeline) on Dribbble.

## Contributing

Suggestions and pull requests are welcome: [suggest a question](https://github.com/lemokami/grind/issues/new?template=question.yml), [report a bug](https://github.com/lemokami/grind/issues/new?template=bug.yml), or read [CONTRIBUTING.md](CONTRIBUTING.md) to add questions yourself.

See [PLAN.md](PLAN.md) for the full plan, the decisions made, and the task list.
