import type { FsrsCard } from './srs/scheduler'

export type Track = 'dsa' | 'frontend' | 'javascript' | 'backend' | 'ai' | 'sql' | 'system-design' | 'lld'
export type Level = 'junior' | 'senior' | 'staff'
export type Difficulty = 'easy' | 'medium' | 'hard'
export type Source = 'leetcode' | 'greatfrontend' | 'hellointerview' | 'datalemur' | 'github' | 'codecrafters' | 'custom'

export const TRACKS: { id: Track; label: string; short: string; code: string; minutes: number }[] = [
  { id: 'dsa', label: 'DSA (LeetCode)', short: 'DSA', code: 'DSA', minutes: 45 },
  { id: 'frontend', label: 'Frontend / UI', short: 'Frontend', code: 'FE', minutes: 45 },
  { id: 'javascript', label: 'JavaScript', short: 'JavaScript', code: 'JS', minutes: 30 },
  { id: 'backend', label: 'Backend', short: 'Backend', code: 'BE', minutes: 40 },
  { id: 'ai', label: 'AI-assisted coding', short: 'AI coding', code: 'AI', minutes: 60 },
  { id: 'sql', label: 'SQL', short: 'SQL', code: 'SQL', minutes: 20 },
  { id: 'system-design', label: 'System Design', short: 'System Design', code: 'HLD', minutes: 45 },
  { id: 'lld', label: 'Low-Level Design', short: 'Low-Level Design', code: 'LLD', minutes: 45 },
]

export const LEVELS: { id: Level; label: string; blurb: string }[] = [
  { id: 'junior', label: 'Junior', blurb: 'Blind 75 and good easies, plus the core set of every other track.' },
  { id: 'senior', label: 'Senior', blurb: 'NeetCode 150 and curated mediums, plus everything in frontend, JS, backend, SQL and design.' },
  { id: 'staff', label: 'Staff', blurb: 'Same as Senior, plus the curated LeetCode hards.' },
]

export const LEVEL_RANK: Record<Level, number> = { junior: 0, senior: 1, staff: 2 }

export interface Question {
  id: string
  track: Track
  title: string
  url?: string
  /** Our own one-line prompt (used where there is no external page, e.g. some LLD problems). */
  prompt?: string
  source: Source
  difficulty?: Difficulty
  level: Level
  lists: string[]
  tags: string[]
  /** Curated order within the track: lower is introduced first. */
  order: number
  /** Question set this belongs to (see data/sets.ts). Filled in for seeds. */
  set?: string
  /** Company id -> how often they ask it (0–100), from the community company lists. */
  companies?: Record<string, number>
  premium?: boolean
  custom?: boolean
}

export interface CardRecord {
  questionId: string
  fsrs: FsrsCard
  due: Date
  introducedAt: Date
  lastReviewedAt: Date
  reviews: number
  notes: string
  /** Marked as already known (Know it well / Seen it, rusty); doesn't count toward weekly targets. */
  known?: boolean
}

export interface ReviewRecord {
  id?: number
  questionId: string
  rating: 1 | 2 | 3 | 4
  reviewedAt: Date
  durationSec?: number
  usedSolution?: boolean
  note?: string
}

export interface Settings {
  onboarded: boolean
  name: string
  level: Level
  tracks: Track[]
  /** @deprecated replaced by `weekly`; kept so old backups still load. */
  newPerDay: number
  /** New questions per week for each track. null = level defaults. */
  weekly: Partial<Record<Track, number>> | null
  backupIntervalDays: number
  lastBackupAt: string | null
  backupSnoozedUntil: string | null
  createdAt: string
  hidePremium: boolean
  desiredRetention: number
  maxIntervalDays: number
  hiddenIds: string[]
  /** Selected question sets. null = use the defaults for the level. */
  sets: string[] | null
  /** Target companies (ids from data/companies.json). Their questions join the plan, most-asked first. */
  companies: string[]
}

export const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  name: '',
  level: 'senior',
  tracks: ['dsa', 'frontend', 'javascript', 'backend', 'ai', 'sql', 'system-design', 'lld'],
  newPerDay: 3,
  weekly: null,
  backupIntervalDays: 3,
  lastBackupAt: null,
  backupSnoozedUntil: null,
  createdAt: new Date().toISOString(),
  hidePremium: false,
  desiredRetention: 0.9,
  maxIntervalDays: 60,
  hiddenIds: [],
  sets: null,
  companies: [],
}

export const RATING_LABELS: Record<1 | 2 | 3 | 4, string> = { 1: 'Again', 2: 'Hard', 3: 'Good', 4: 'Easy' }
