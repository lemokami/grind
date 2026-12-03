import type { Level, Question, Settings, Track } from '../types'
import { TRACKS } from '../types'

export interface QuestionSet {
  id: string
  track: Track
  label: string
  description: string
  /** Levels that pre-select this set. Empty = optional, never pre-selected. */
  defaultFor: Level[]
  /** Filled automatically from target companies; not shown in the set picker. */
  auto?: boolean
}

const ALL: Level[] = ['junior', 'senior', 'staff']
const SENIOR_UP: Level[] = ['senior', 'staff']

/**
 * Levels only change the LeetCode (DSA) sets. Every other track gives its core set to
 * juniors and everything to seniors and staff. People can pick any combination.
 */
export const SETS: QuestionSet[] = [
  { id: 'dsa-blind75', track: 'dsa', label: 'Blind 75', description: 'The classic 75 must-know problems', defaultFor: ALL },
  { id: 'dsa-easies', track: 'dsa', label: 'Good easies', description: 'Short warm-ups that teach a pattern', defaultFor: ['junior'] },
  { id: 'dsa-neetcode', track: 'dsa', label: 'NeetCode 150', description: 'The 75 extra problems that complete NeetCode 150', defaultFor: SENIOR_UP },
  { id: 'dsa-mediums', track: 'dsa', label: 'Curated mediums', description: 'Common interview mediums beyond NeetCode', defaultFor: SENIOR_UP },
  { id: 'dsa-hards', track: 'dsa', label: 'Curated hards', description: 'Hard problems that show up in top-tier loops', defaultFor: ['staff'] },
  { id: 'dsa-company', track: 'dsa', label: 'Company questions', description: 'More LeetCode questions your target companies ask', defaultFor: [], auto: true },

  { id: 'fe-core', track: 'frontend', label: 'GFE 75: UI & browser', description: 'Core UI components and HTML/CSS/browser concepts', defaultFor: ALL },
  { id: 'fe-ui', track: 'frontend', label: 'More UI coding', description: 'Harder components, React hooks, accessibility', defaultFor: SENIOR_UP },
  { id: 'fe-sd', track: 'frontend', label: 'Front-end system design', description: 'News feed, chat, editors, e-commerce', defaultFor: SENIOR_UP },

  { id: 'js-core', track: 'javascript', label: 'GFE 75: JavaScript', description: 'debounce, Promise.all, deep clone, closures, event loop', defaultFor: ALL },
  { id: 'js-more', track: 'javascript', label: 'More JS utilities', description: 'Polyfills, lodash-style helpers, async utilities', defaultFor: SENIOR_UP },
  { id: 'js-hard', track: 'javascript', label: 'Hard JavaScript', description: 'Promise from scratch, Immer, MobX, query builders', defaultFor: SENIOR_UP },

  { id: 'be-tech', track: 'backend', label: 'Key technologies', description: 'Postgres, Redis, Kafka, DynamoDB, Elasticsearch…', defaultFor: ALL },
  { id: 'be-concurrency', track: 'backend', label: 'Concurrency', description: 'LeetCode threading problems: ordering, locks, queues', defaultFor: ALL },
  { id: 'be-patterns', track: 'backend', label: 'Backend patterns', description: 'Scaling reads/writes, contention, long-running tasks', defaultFor: SENIOR_UP },
  { id: 'be-projects', track: 'backend', label: 'Build-your-own projects', description: 'CodeCrafters: your own Redis, SQLite, Kafka (multi-day, paid)', defaultFor: [] },

  { id: 'ai-fundamentals', track: 'ai', label: 'AI interview fundamentals', description: 'Formats, planning, driving the AI, verifying its output', defaultFor: ALL },
  { id: 'ai-problems', track: 'ai', label: 'AI coding problems', description: 'Problems from AI-enabled rounds: Kitchen Orders, Route Planner…', defaultFor: ALL },
  { id: 'ai-open', track: 'ai', label: 'Open-ended codebase work', description: 'Extend, debug, refactor and review real repos with an AI', defaultFor: SENIOR_UP },

  { id: 'sql-50', track: 'sql', label: 'LeetCode SQL 50', description: 'Joins, aggregation, subqueries, window functions', defaultFor: ALL },
  { id: 'sql-datalemur', track: 'sql', label: 'DataLemur', description: 'Real company SQL questions, easy to hard', defaultFor: SENIOR_UP },
  { id: 'sql-company', track: 'sql', label: 'Company SQL questions', description: 'SQL questions your target companies ask', defaultFor: [], auto: true },

  { id: 'hld-starter', track: 'system-design', label: 'Core concepts & starters', description: 'Caching, sharding, CAP, plus Bitly, Dropbox, Yelp', defaultFor: ALL },
  { id: 'hld-breakdowns', track: 'system-design', label: 'Problem breakdowns', description: 'Ticketmaster, WhatsApp, Uber, Google Docs, payments…', defaultFor: SENIOR_UP },

  { id: 'lld-classic', track: 'lld', label: 'Classic OOD', description: 'Parking lot, elevator, LRU cache, vending machine', defaultFor: ALL },
  { id: 'lld-advanced', track: 'lld', label: 'Bigger designs', description: 'Splitwise, chess, BookMyShow, ride sharing…', defaultFor: SENIOR_UP },
  { id: 'lld-concurrency', track: 'lld', label: 'Concurrent designs', description: 'Thread-safe cache, worker pools, blocking queues', defaultFor: SENIOR_UP },
]

export const SET_BY_ID = new Map(SETS.map((s) => [s.id, s]))

/** Which set a seeded question belongs to. */
export function setOf(q: Question): string {
  const has = (l: string) => q.lists.includes(l)
  switch (q.track) {
    case 'dsa':
      if (has('blind75')) return 'dsa-blind75'
      if (has('good-easies')) return 'dsa-easies'
      if (has('neetcode150')) return 'dsa-neetcode'
      if (has('curated-mediums')) return 'dsa-mediums'
      return 'dsa-hards'
    case 'frontend':
      if (q.tags.includes('fe-system-design')) return 'fe-sd'
      return has('gfe75') ? 'fe-core' : 'fe-ui'
    case 'javascript':
      if (has('gfe75')) return 'js-core'
      return q.difficulty === 'hard' ? 'js-hard' : 'js-more'
    case 'backend':
      if (q.tags.includes('pattern')) return 'be-patterns'
      if (q.tags.includes('concurrency')) return 'be-concurrency'
      if (q.tags.includes('project')) return 'be-projects'
      return 'be-tech'
    case 'ai':
      if (q.tags.includes('ai-fundamentals')) return 'ai-fundamentals'
      return q.tags.includes('ai-open-ended') ? 'ai-open' : 'ai-problems'
    case 'sql':
      return has('sql50') ? 'sql-50' : 'sql-datalemur'
    case 'system-design':
      return q.tags.includes('concept') || q.difficulty === 'easy' ? 'hld-starter' : 'hld-breakdowns'
    case 'lld':
      if (q.tags.includes('concurrency')) return 'lld-concurrency'
      return q.level === 'junior' ? 'lld-classic' : 'lld-advanced'
  }
}

export const defaultSets = (level: Level) => SETS.filter((s) => s.defaultFor.includes(level)).map((s) => s.id)

/** The sets in effect: what the user picked, or the level defaults. */
export const selectedSets = (settings: Pick<Settings, 'sets' | 'level'>) => new Set(settings.sets ?? defaultSets(settings.level))

/** Tracks that have at least one selected set, in canonical order. */
export const tracksFromSets = (sets: Iterable<string>) => {
  const on = new Set([...sets].map((id) => SET_BY_ID.get(id)?.track))
  return TRACKS.map((t) => t.id).filter((t) => on.has(t))
}

/** Is this question part of the user's plan? Custom questions always are. */
export function inPlan(q: Question, sets: Set<string>, settings: Pick<Settings, 'hidePremium'> & { companies?: string[] }) {
  if (q.custom) return true
  if (settings.hidePremium && q.premium) return false
  // Anything your target companies ask is in, whatever set it's in.
  if (q.companies && settings.companies?.some((c) => q.companies![c] != null)) return true
  return q.set ? sets.has(q.set) : false
}

/** Everything the app needs to know about what's "in" for this user. */
export function planOf(settings: Pick<Settings, 'sets' | 'level' | 'hidePremium'> & { companies?: string[] }) {
  const sets = selectedSets(settings)
  const tracks = tracksFromSets(settings.companies?.length ? [...sets, 'dsa-company'] : sets)
  return { sets, tracks, has: (q: Question) => inPlan(q, sets, settings) }
}
