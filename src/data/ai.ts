import type { Question } from '../types'

const HI = 'https://www.hellointerview.com/learn/ai-coding'

/** How AI-enabled coding interviews work and how to drive the assistant (Hello Interview, verified 2026-12-03). */
const FUNDAMENTALS: [string, string][] = [
  ['overview/interview-formats', 'AI-enabled interview formats'],
  ['fundamentals/codebase-orientation', 'Orienting in an unfamiliar codebase'],
  ['fundamentals/planning-your-approach', 'Planning before you prompt'],
  ['fundamentals/driving-the-ai', 'Driving the AI while you build'],
  ['fundamentals/verification-and-testing', 'Verifying and testing AI output'],
  ['fundamentals/communication', 'Talking through an AI-assisted session'],
]

/** Hello Interview AI coding problem breakdowns: the kind of problems asked in AI-enabled rounds. */
const PROBLEMS: [string, string][] = [
  ['kitchen-orders', 'Kitchen Orders'],
  ['spell-checker', 'Spell Checker'],
  ['task-scheduler', 'Task Scheduler'],
  ['card-game', 'Card Game'],
  ['connect-four', 'Connect Four'],
  ['battleship', 'Battleship'],
  ['maze-solver', 'Maze Solver'],
  ['route-planner', 'Route Planner'],
  ['friend-recommender', 'Friend Recommender'],
  ['inventory-packer', 'Inventory Packer'],
  ['word-container', 'Word Container'],
  ['maximize-unique-chars', 'Maximize Unique Characters'],
  ['nonogram-solver', 'Nonogram Solver'],
]

/** Our own open-ended exercises in the style of AI-enabled "extend this codebase" rounds. */
const OPEN_ENDED: [string, string, string][] = [
  ['rate-limit-api', 'Add rate limiting to an existing API', 'Clone any small REST API you know (or scaffold one). With your AI assistant, add per-user rate limiting with tests and a clear 429 response. Time-box 60 min; judge yourself on the plan, the tests, and how often you had to correct the AI.'],
  ['fix-flaky-tests', 'Find and fix a flaky test suite', 'Take a repo with async tests, make one flaky on purpose (timing, shared state), then use the AI to diagnose and fix it. Did you verify the root cause, or accept the first plausible patch?'],
  ['feature-in-unknown-repo', 'Ship a feature in a repo you have never seen', 'Pick an unfamiliar open-source project. Use the AI to map the codebase, then add a small feature end to end (UI or CLI flag + tests). Rate how quickly you oriented and how clean the diff is.'],
  ['refactor-legacy-module', 'Refactor a messy module safely', 'Find a long, untested file. Write characterisation tests first (with AI help), then refactor in small steps. Rate whether behaviour stayed the same and whether the AI ever broke a test you missed.'],
  ['ai-code-review', 'Review an AI-written pull request', 'Have the AI implement a feature, then review its PR as a senior engineer: correctness, edge cases, security, naming. List what you would block on and why.'],
]

export const AI_QUESTIONS: Question[] = [
  ...FUNDAMENTALS.map(([slug, title], i): Question => ({
    id: `hi-ai-${slug.split('/').pop()}`,
    track: 'ai',
    title,
    url: `${HI}/${slug}`,
    prompt: 'Read it, then explain the key ideas back in your own words and note one habit you will change in your next AI-assisted session.',
    source: 'hellointerview',
    level: 'junior',
    lists: ['hi-ai-coding'],
    tags: ['ai-fundamentals'],
    order: i * 3,
  })),
  ...PROBLEMS.map(([slug, title], i): Question => ({
    id: `hi-ai-problem-${slug}`,
    track: 'ai',
    title,
    url: `${HI}/problem-breakdowns/${slug}`,
    prompt: 'Solve it in a fresh project with your AI assistant (Cursor, Claude Code, Copilot…), 45–60 min. Plan before prompting, steer, and verify with tests. Then read the breakdown and rate both the result and how well you drove the AI.',
    source: 'hellointerview',
    level: 'junior',
    lists: ['hi-ai-coding'],
    tags: ['ai-problem'],
    order: i * 3 + 1,
  })),
  ...OPEN_ENDED.map(([slug, title, prompt], i): Question => ({
    id: `ai-open-${slug}`,
    track: 'ai',
    title,
    prompt,
    source: 'custom',
    level: 'senior',
    lists: [],
    tags: ['ai-open-ended'],
    order: 100 + i,
  })),
]
