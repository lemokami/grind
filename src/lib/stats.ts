import type { CardRecord, Question, ReviewRecord, Settings, Track } from '../types'
import { LEVEL_RANK } from '../types'
import { currentIntervalDays, MASTERED_DAYS } from '../srs/scheduler'
import { addDays, dayKey, endOfToday, startOfDay } from './dates'

export function reviewsByDay(reviews: ReviewRecord[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const r of reviews) {
    const k = dayKey(r.reviewedAt)
    m.set(k, (m.get(k) ?? 0) + 1)
  }
  return m
}

/** Consecutive days with at least one review, ending today (or yesterday if nothing yet today). */
export function streak(byDay: Map<string, number>, now = new Date()): number {
  let d = startOfDay(now)
  if (!byDay.has(dayKey(d))) d = addDays(d, -1)
  let n = 0
  while (byDay.has(dayKey(d))) {
    n++
    d = addDays(d, -1)
  }
  return n
}

export function longestStreak(byDay: Map<string, number>): number {
  const days = [...byDay.keys()].sort()
  let best = 0
  let run = 0
  let prev: Date | null = null
  for (const k of days) {
    const d = new Date(`${k}T00:00:00`)
    run = prev && dayKey(addDays(prev, 1)) === k ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  return best
}

/** Due counts for the next `days` days; overdue cards are counted on day 0. */
export function upcomingLoad(cards: CardRecord[], hidden: Set<string>, days = 14, now = new Date()) {
  const start = startOfDay(now)
  const out = Array.from({ length: days }, (_, i) => ({ date: addDays(start, i), count: 0 }))
  const todayEnd = endOfToday(now)
  for (const c of cards) {
    if (hidden.has(c.questionId)) continue
    const idx = c.due < todayEnd ? 0 : Math.round((startOfDay(c.due).getTime() - start.getTime()) / 86_400_000)
    if (idx >= 0 && idx < days) out[idx].count++
  }
  return out
}

export interface Progress {
  key: string
  total: number
  started: number
  mastered: number
}

function progressOf(key: string, qs: Question[], cards: Map<string, CardRecord>): Progress {
  let started = 0
  let mastered = 0
  for (const q of qs) {
    const c = cards.get(q.id)
    if (!c) continue
    started++
    if (currentIntervalDays(c) >= MASTERED_DAYS) mastered++
  }
  return { key, total: qs.length, started, mastered }
}

export function trackProgress(questions: Question[], cardList: CardRecord[], settings: Settings): Progress[] {
  const cards = new Map(cardList.map((c) => [c.questionId, c]))
  const rank = LEVEL_RANK[settings.level]
  const inScope = questions.filter((q) => LEVEL_RANK[q.level] <= rank || cards.has(q.id))
  const tracks = [...new Set(inScope.map((q) => q.track))] as Track[]
  return tracks.map((t) => progressOf(t, inScope.filter((q) => q.track === t), cards))
}

export function listProgress(questions: Question[], cardList: CardRecord[], lists: string[]): Progress[] {
  const cards = new Map(cardList.map((c) => [c.questionId, c]))
  return lists.map((l) => progressOf(l, questions.filter((q) => q.lists.includes(l)), cards))
}
