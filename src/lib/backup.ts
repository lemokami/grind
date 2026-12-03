import { z } from 'zod'
import { db as defaultDb, getSettings, saveSettings, type GrindDB } from '../db/db'
import type { CardRecord, Question, ReviewRecord, Settings } from '../types'
import { DEFAULT_SETTINGS } from '../types'
import { DAY_MS, dayKey } from './dates'

export const BACKUP_SCHEMA_VERSION = 1

const date = z.coerce.date()

const fsrsCard = z
  .object({ dueAt: date, lastReviewAt: date.nullable() })
  .passthrough()

const cardSchema = z.object({
  questionId: z.string(),
  fsrs: fsrsCard,
  due: date,
  introducedAt: date,
  lastReviewedAt: date,
  reviews: z.number(),
  notes: z.string().default(''),
  known: z.boolean().optional(),
  breezed: z.boolean().optional(),
})

const reviewSchema = z.object({
  questionId: z.string(),
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  reviewedAt: date,
  durationSec: z.number().optional(),
  usedSolution: z.boolean().optional(),
  note: z.string().optional(),
})

const questionSchema = z
  .object({
    id: z.string(),
    track: z.enum(['dsa', 'frontend', 'javascript', 'backend', 'ai', 'sql', 'system-design', 'lld']),
    title: z.string(),
    level: z.enum(['junior', 'senior', 'staff']),
  })
  .passthrough()

export const backupSchema = z.object({
  app: z.literal('grind'),
  schemaVersion: z.number().int().max(BACKUP_SCHEMA_VERSION),
  exportedAt: z.string(),
  settings: z.record(z.string(), z.unknown()),
  cards: z.array(cardSchema),
  reviews: z.array(reviewSchema),
  customQuestions: z.array(questionSchema).default([]),
})

export type Backup = z.infer<typeof backupSchema>

export async function exportBackup(database: GrindDB = defaultDb) {
  const [settings, cards, reviews, customQuestions] = await Promise.all([
    getSettings(database),
    database.cards.toArray(),
    database.reviews.toArray(),
    database.customQuestions.toArray(),
  ])
  return {
    app: 'grind' as const,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    settings,
    cards,
    reviews: reviews.map(({ id: _id, ...r }) => r),
    customQuestions,
  }
}

/** Triggers a browser download and records the backup time. */
export async function downloadBackup(database: GrindDB = defaultDb) {
  const data = await exportBackup(database)
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `grind-backup-${dayKey(new Date())}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  await saveSettings({ lastBackupAt: new Date().toISOString(), backupSnoozedUntil: null }, database)
}

export function parseBackup(json: unknown): Backup {
  return backupSchema.parse(json)
}

export type ImportMode = 'replace' | 'merge'

export async function importBackup(backup: Backup, mode: ImportMode, database: GrindDB = defaultDb) {
  const cards = backup.cards as unknown as CardRecord[]
  const reviews = backup.reviews as ReviewRecord[]
  const custom = backup.customQuestions as unknown as Question[]
  await database.transaction('rw', [database.cards, database.reviews, database.customQuestions, database.kv], async () => {
    if (mode === 'replace') {
      await Promise.all([database.cards.clear(), database.reviews.clear(), database.customQuestions.clear()])
      await database.cards.bulkPut(cards)
      await database.reviews.bulkAdd(reviews)
      await database.customQuestions.bulkPut(custom)
      const s = { ...DEFAULT_SETTINGS, ...(backup.settings as Partial<Settings>), onboarded: true }
      await saveSettings(s, database)
      return
    }
    // merge: keep the most recently reviewed card per question; union reviews.
    const existing = new Map((await database.cards.toArray()).map((c) => [c.questionId, c]))
    const winners = cards.filter((c) => {
      const cur = existing.get(c.questionId)
      return !cur || c.lastReviewedAt > cur.lastReviewedAt
    })
    await database.cards.bulkPut(winners)
    const seen = new Set((await database.reviews.toArray()).map((r) => `${r.questionId}@${r.reviewedAt.getTime()}`))
    await database.reviews.bulkAdd(reviews.filter((r) => !seen.has(`${r.questionId}@${r.reviewedAt.getTime()}`)))
    await database.customQuestions.bulkPut(custom)
    const cur = await getSettings(database)
    const incomingHidden = ((backup.settings as Partial<Settings>).hiddenIds ?? []) as string[]
    await saveSettings({ hiddenIds: [...new Set([...cur.hiddenIds, ...incomingHidden])] }, database)
  })
}

/** Is a backup reminder due? Only nags once there is progress worth losing. */
export function backupDue(settings: Settings, hasProgress: boolean, now = new Date()): boolean {
  if (!hasProgress) return false
  if (settings.backupSnoozedUntil && new Date(settings.backupSnoozedUntil) > now) return false
  const since = new Date(settings.lastBackupAt ?? settings.createdAt)
  return now.getTime() - since.getTime() >= settings.backupIntervalDays * DAY_MS
}
