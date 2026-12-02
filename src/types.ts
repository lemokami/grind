import type { FsrsCard } from './srs/scheduler'

export type Track = 'dsa' | 'frontend' | 'javascript' | 'sql' | 'system-design' | 'lld'
export type Level = 'junior' | 'senior' | 'staff'
export type Difficulty = 'easy' | 'medium' | 'hard'
export type Source = 'leetcode' | 'greatfrontend' | 'hellointerview' | 'datalemur' | 'github' | 'custom'

export const TRACKS: { id: Track; label: string; short: string; code: string; minutes: number }[] = [
  { id: 'dsa', label: 'DSA (LeetCode)', short: 'DSA', code: 'DSA', minutes: 45 },
  { id: 'frontend', label: 'Frontend / UI', short: 'Frontend', code: 'FE', minutes: 45 },
  { id: 'javascript', label: 'JavaScript', short: 'JavaScript', code: 'JS', minutes: 30 },
  { id: 'sql', label: 'SQL', short: 'SQL', code: 'SQL', minutes: 20 },
  { id: 'system-design', label: 'System Design', short: 'System Design', code: 'HLD', minutes: 45 },
  { id: 'lld', label: 'Low-Level Design', short: 'Low-Level Design', code: 'LLD', minutes: 45 },
]

export const LEVELS: { id: Level; label: string; blurb: string }[] = [
  { id: 'junior', label: 'Junior', blurb: 'Blind 75, good easies, GFE 75 core, SQL 50, intro system design and classic LLD.' },
  { id: 'senior', label: 'Senior', blurb: '+ NeetCode 150, curated mediums, harder UI/JS, window-function SQL, most HLD/LLD.' },
  { id: 'staff', label: 'Staff', blurb: 'Everything, including the hard tail of every track.' },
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
  newPerDay: number
  backupIntervalDays: number
  lastBackupAt: string | null
  backupSnoozedUntil: string | null
  createdAt: string
  hidePremium: boolean
  desiredRetention: number
  maxIntervalDays: number
  hiddenIds: string[]
}

export const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  name: '',
  level: 'senior',
  tracks: ['dsa', 'frontend', 'javascript', 'sql', 'system-design', 'lld'],
  newPerDay: 3,
  backupIntervalDays: 3,
  lastBackupAt: null,
  backupSnoozedUntil: null,
  createdAt: new Date().toISOString(),
  hidePremium: false,
  desiredRetention: 0.9,
  maxIntervalDays: 60,
  hiddenIds: [],
}

export const RATING_LABELS: Record<1 | 2 | 3 | 4, string> = { 1: 'Again', 2: 'Hard', 3: 'Good', 4: 'Easy' }
