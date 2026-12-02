import type { CardRecord, Question, Settings, Track } from '../types'
import { LEVEL_RANK } from '../types'
import { dayKey, endOfToday } from './dates'

export interface TodayQueue {
  due: { question: Question; card: CardRecord }[]
  fresh: Question[]
  newDoneToday: number
  reviewedToday: number
}

/** Questions the user can be given as "new", in curated order per track. */
export function eligibleNew(questions: Question[], cards: Map<string, CardRecord>, settings: Settings): Question[] {
  const hidden = new Set(settings.hiddenIds)
  const enabled = new Set(settings.tracks)
  const maxRank = LEVEL_RANK[settings.level]
  return questions
    .filter(
      (q) =>
        enabled.has(q.track) &&
        !cards.has(q.id) &&
        !hidden.has(q.id) &&
        LEVEL_RANK[q.level] <= maxRank &&
        !(settings.hidePremium && q.premium),
    )
    .sort((a, b) => a.order - b.order)
}

/** Round-robin across enabled tracks; the starting track rotates daily so no track always goes first. */
export function rotate(byTrack: Map<Track, Question[]>, order: Track[], take: number, dayIndex: number): Question[] {
  const tracks = order.filter((t) => (byTrack.get(t)?.length ?? 0) > 0)
  const out: Question[] = []
  if (!tracks.length || take <= 0) return out
  const cursors = new Map<Track, number>(tracks.map((t) => [t, 0]))
  let i = dayIndex % tracks.length
  let emptyRounds = 0
  while (out.length < take && emptyRounds < tracks.length) {
    const t = tracks[i % tracks.length]
    const list = byTrack.get(t)!
    const c = cursors.get(t)!
    if (c < list.length) {
      out.push(list[c])
      cursors.set(t, c + 1)
      emptyRounds = 0
    } else emptyRounds++
    i++
  }
  return out
}

export function buildToday(questions: Question[], cardList: CardRecord[], settings: Settings, now = new Date()): TodayQueue {
  const byId = new Map(questions.map((q) => [q.id, q]))
  const cards = new Map(cardList.map((c) => [c.questionId, c]))
  const hidden = new Set(settings.hiddenIds)
  const enabled = new Set(settings.tracks)
  const today = dayKey(now)
  const cutoff = endOfToday(now)

  const due = cardList
    .filter((c) => c.due < cutoff && !hidden.has(c.questionId) && dayKey(c.lastReviewedAt) !== today)
    .map((card) => ({ card, question: byId.get(card.questionId)! }))
    .filter((x) => x.question && enabled.has(x.question.track))
    .sort((a, b) => a.card.due.getTime() - b.card.due.getTime())

  const newDoneToday = cardList.filter((c) => dayKey(c.introducedAt) === today).length
  const reviewedToday = cardList.filter((c) => dayKey(c.lastReviewedAt) === today).length
  // Keep today's picks stable while you work through them: run the rotation as if the
  // questions started today were still new, then drop the ones already started.
  const startedToday = new Set(cardList.filter((c) => dayKey(c.introducedAt) === today).map((c) => c.questionId))
  const notStartedBeforeToday = new Map([...cards].filter(([id]) => !startedToday.has(id)))
  const byTrack = new Map<Track, Question[]>()
  for (const q of eligibleNew(questions, notStartedBeforeToday, settings)) {
    if (!byTrack.has(q.track)) byTrack.set(q.track, [])
    byTrack.get(q.track)!.push(q)
  }
  const dayIndex = Math.floor(new Date(today).getTime() / 86_400_000)
  const picks = rotate(byTrack, settings.tracks, settings.newPerDay, dayIndex)
  let fresh = picks.filter((q) => !startedToday.has(q.id))
  // If something outside today's picks was started (e.g. from Browse), it still counts against the limit.
  fresh = fresh.slice(0, Math.max(0, settings.newPerDay - newDoneToday))

  return { due, fresh, newDoneToday, reviewedToday }
}
