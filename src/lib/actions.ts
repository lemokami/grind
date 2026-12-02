import { db, getSettings, saveSettings } from '../db/db'
import { applyReview, type ReviewInput } from '../srs/scheduler'
import type { Question } from '../types'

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
