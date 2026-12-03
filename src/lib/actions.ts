import { db, getSettings, saveSettings } from '../db/db'
import { applyReview, type ReviewInput } from '../srs/scheduler'
import type { Question } from '../types'
import { addDays, dayKey, startOfDay } from './dates'

export async function rateQuestion(input: ReviewInput, now = new Date()) {
  const settings = await getSettings()
  const existing = await db.cards.get(input.questionId)
  const { card, review } = await applyReview(existing, input, settings, now)
  await db.transaction('rw', db.cards, db.reviews, async () => {
    await db.cards.put(card)
    await db.reviews.add(review)
  })
  return card
}

export async function saveNotes(questionId: string, notes: string) {
  await db.cards.update(questionId, { notes })
}

export async function setHidden(questionId: string, hidden: boolean) {
  const s = await getSettings()
  const set = new Set(s.hiddenIds)
  if (hidden) set.add(questionId)
  else set.delete(questionId)
  await saveSettings({ hiddenIds: [...set] })
}

/** Forget progress for one question; it becomes "new" again. Review history is kept for stats. */
export async function resetQuestion(questionId: string) {
  await db.cards.delete(questionId)
}

export async function addCustomQuestion(q: Omit<Question, 'id' | 'order' | 'source' | 'custom'>) {
  const id = `custom-${crypto.randomUUID()}`
  await db.customQuestions.add({ ...q, id, source: 'custom', custom: true, order: -1 }) // custom questions are introduced first
  return id
}

export async function deleteCustomQuestion(id: string) {
  await db.transaction('rw', db.customQuestions, db.cards, async () => {
    await db.customQuestions.delete(id)
    await db.cards.delete(id)
  })
}

export async function wipeEverything() {
  await db.transaction('rw', [db.cards, db.reviews, db.customQuestions, db.kv], async () => {
    await Promise.all([db.cards.clear(), db.reviews.clear(), db.customQuestions.clear(), db.kv.clear()])
  })
}

/**
 * Onboarding calibration: record how a question feels without it counting as today's work.
 * Schedules it as if rated yesterday and writes only the card (no review row, so streaks and time stay clean).
 */
export async function seedCalibration(answers: { questionId: string; grade: 2 | 3 | 4 }[]) {
  if (!answers.length) return
  const settings = await getSettings()
  const yesterday = new Date(Date.now() - 86_400_000)
  yesterday.setHours(12, 0, 0, 0)
  const cards = []
  for (const a of answers) {
    const { card } = await applyReview(undefined, { questionId: a.questionId, grade: a.grade }, settings, yesterday)
    cards.push({ ...card, known: true })
  }
  await db.cards.bulkPut(cards)
}

/** Push a question to tomorrow: it leaves today's queue and comes back first thing tomorrow. */
export async function skipToTomorrow(questionId: string, now = new Date()) {
  const s = await getSettings()
  const today = dayKey(now)
  const snoozed = Object.fromEntries(Object.entries(s.snoozed ?? {}).filter(([, until]) => until > today))
  snoozed[questionId] = dayKey(addDays(startOfDay(now), 1))
  await saveSettings({ snoozed })
}

export async function unskip(questionId: string) {
  const s = await getSettings()
  const snoozed = { ...(s.snoozed ?? {}) }
  delete snoozed[questionId]
  await saveSettings({ snoozed })
}
