import { DefaultScheduler } from 'ts-fsrs'
import type { CardRecord, ReviewRecord, Settings } from '../types'
import { addDays, startOfDay } from '../lib/dates'

export type Grade = 1 | 2 | 3 | 4

const makeScheduler = (o: Pick<Settings, 'desiredRetention' | 'maxIntervalDays'>) =>
  DefaultScheduler({
    version: 'FSRS-7',
    desiredRetention: o.desiredRetention,
    maximumInterval: o.maxIntervalDays,
    enableShortTerm: false,
    enableFuzz: false,
  })

type Scheduler = Awaited<ReturnType<typeof makeScheduler>>

/** The card shape the FSRS scheduler produces and consumes (stored as-is in IndexedDB). */
export type FsrsCard = ReturnType<Scheduler['newCard']>

const cache = new Map<string, Promise<Scheduler>>()

/**
 * FSRS scheduler tuned for interview questions:
 * - no same-day learning steps (a question is a 20–60 min task, not a flashcard)
 * - capped maximum interval so nothing disappears for months before an interview
 */
export function getScheduler(opts: Pick<Settings, 'desiredRetention' | 'maxIntervalDays'>): Promise<Scheduler> {
  const key = `${opts.desiredRetention}:${opts.maxIntervalDays}`
  let s = cache.get(key)
  if (!s) {
    s = makeScheduler(opts)
    cache.set(key, s)
  }
  return s
}

/** Snap FSRS's due date to a whole local day, at least tomorrow. */
function snapDue(fsrsDue: Date, now: Date, maxDays: number): { due: Date; days: number } {
  const raw = (fsrsDue.getTime() - now.getTime()) / 86_400_000
  const days = Math.min(maxDays, Math.max(1, Math.round(raw)))
  return { due: startOfDay(addDays(now, days)), days }
}

export async function previewIntervals(
  card: FsrsCard | undefined,
  settings: Settings,
  now = new Date(),
): Promise<Record<Grade, number>> {
  const s = await getScheduler(settings)
  const c = card ?? s.newCard({ now })
  const out = {} as Record<Grade, number>
  for (const p of s.preview({ card: c, now })) {
    out[p.grade as Grade] = snapDue(p.card.dueAt, now, settings.maxIntervalDays).days
  }
  return out
}

export interface ReviewInput {
  questionId: string
  grade: Grade
  durationSec?: number
  usedSolution?: boolean
  note?: string
}

/** Pure-ish: returns the next card + review row; the caller persists them. */
export async function applyReview(
  existing: CardRecord | undefined,
  input: ReviewInput,
  settings: Settings,
  now = new Date(),
): Promise<{ card: CardRecord; review: ReviewRecord }> {
  const s = await getScheduler(settings)
  // Looking at the solution caps the grade at Hard.
  const grade = (input.usedSolution ? Math.min(input.grade, 2) : input.grade) as Grade
  const prev = existing?.fsrs ?? s.newCard({ now })
  const result = s.review({ card: prev, grade, now })
  const { due } = snapDue(result.card.dueAt, now, settings.maxIntervalDays)
  const fsrs: FsrsCard = { ...result.card, dueAt: due }
  const card: CardRecord = {
    questionId: input.questionId,
    fsrs,
    due,
    introducedAt: existing?.introducedAt ?? now,
    lastReviewedAt: now,
    reviews: (existing?.reviews ?? 0) + 1,
    notes: existing?.notes ?? '',
    // Easy on the very first go: it didn't need learning, so it doesn't count toward the week.
    ...(existing ? (existing.breezed ? { breezed: true } : {}) : grade === 4 ? { breezed: true } : {}),
  }
  const review: ReviewRecord = {
    questionId: input.questionId,
    rating: grade,
    reviewedAt: now,
    durationSec: input.durationSec,
    usedSolution: input.usedSolution || undefined,
    note: input.note || undefined,
  }
  return { card, review }
}

/** Interval (days) the card is currently scheduled for. Used for "mastered" stats. */
export const currentIntervalDays = (c: CardRecord) =>
  Math.round((c.due.getTime() - startOfDay(c.lastReviewedAt).getTime()) / 86_400_000)

export const MASTERED_DAYS = 21
