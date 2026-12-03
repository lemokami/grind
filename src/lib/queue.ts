import type { CardRecord, Question, Settings, Track } from '../types'
import { TRACKS } from '../types'
import { planOf } from '../data/sets'
import { companyScore } from '../data/companies'
import { addDays, dayKey, endOfToday, startOfDay } from './dates'
import { buildPlan, setRanks, trackOpens } from './timeline'
import { TRACK_PHASE, dailyCap, joinedDayIndex, owedBy, weekDayIndex, weekStartOf, weeklyOf } from './weekly'

export interface TodayQueue {
  due: { question: Question; card: CardRecord }[]
  fresh: Question[]
  newDoneToday: number
  reviewedToday: number
}

/**
 * Questions the user can be given as "new": in the plan, not started, not hidden or skipped.
 * Tracks you moved later on the Plan timeline give nothing until that day (unless
 * `includeUpcoming`). Within a track: your own questions, then target-company questions
 * (most asked first), then each set in order; hard ones wait until the easier ones in their
 * group are started.
 */
export function eligibleNew(questions: Question[], cards: Map<string, CardRecord>, settings: Settings, now = new Date(), { includeUpcoming = false } = {}): Question[] {
  const hidden = new Set(settings.hiddenIds)
  const snoozed = settings.snoozed ?? {}
  const plan = planOf(settings)
  const today = dayKey(now)
  const todayStart = startOfDay(now).getTime()
  const opens = trackOpens(buildPlan(questions, cards, settings, now))
  const opensAt = (q: Question) => opens.get(q.track)?.getTime() ?? todayStart
  const ranks = setRanks(settings)
  const companies = settings.companies ?? []
  // Groups, worked through in order: your own questions, then anything a target company asks
  // (whatever set it's in), then each set in turn.
  const group = (q: Question) => (q.custom || !q.set ? -2 : companyScore(q, companies) > 0 ? -1 : (ranks.get(q.set) ?? 0))
  // Within a group, easy and medium come before hard, so you warm up on the pattern first.
  const hard = (q: Question) => (q.difficulty === 'hard' ? 1 : 0)
  return questions
    .filter((q) => plan.has(q) && !cards.has(q.id) && !hidden.has(q.id) && !((snoozed[q.id] ?? '') > today) && (includeUpcoming || opensAt(q) <= todayStart))
    .sort((a, b) => opensAt(a) - opensAt(b) || group(a) - group(b) || hard(a) - hard(b) || companyScore(b, companies) - companyScore(a, companies) || a.order - b.order)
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
  const plan = planOf(settings)
  const today = dayKey(now)
  const cutoff = endOfToday(now)

  const snoozed = settings.snoozed ?? {}
  const isSnoozed = (id: string) => (snoozed[id] ?? '') > today
  const due = cardList
    .filter((c) => c.due < cutoff && !hidden.has(c.questionId) && !isSnoozed(c.questionId) && dayKey(c.lastReviewedAt) !== today)
    .map((card) => ({ card, question: byId.get(card.questionId)! }))
    .filter((x) => x.question && plan.has(x.question))
    .sort((a, b) => a.card.due.getTime() - b.card.due.getTime())

  // Known and too-easy questions don't use up the week: another one is given in their place.
  const counted = cardList.filter((c) => !c.known && !c.breezed)
  const newDoneToday = counted.filter((c) => dayKey(c.introducedAt) === today).length
  const reviewedToday = cardList.filter((c) => dayKey(c.lastReviewedAt) === today).length

  // Weekly targets per track, spread across the week (see lib/weekly.ts).
  const weekly = weeklyOf(settings, plan.tracks)
  const weekStart = weekStartOf(now)
  const dayIdx = weekDayIndex(now)
  const joinedIdx = joinedDayIndex(settings, now)
  const startedToday = new Set(counted.filter((c) => dayKey(c.introducedAt) === today).map((c) => c.questionId))
  const startedTodayByTrack = new Map<Track, number>()
  const beforeTodayByTrack = new Map<Track, number>()
  for (const c of counted) {
    const q = byId.get(c.questionId)
    if (!q || c.introducedAt < weekStart) continue
    const m = startedToday.has(c.questionId) ? startedTodayByTrack : beforeTodayByTrack
    m.set(q.track, (m.get(q.track) ?? 0) + 1)
  }

  // Keep today's picks stable while you work through them: pick as if the questions
  // started today were still new, then drop the ones already started.
  const notStartedBeforeToday = new Map([...cards].filter(([id]) => !startedToday.has(id)))
  const byTrack = new Map<Track, Question[]>()
  for (const q of eligibleNew(questions, notStartedBeforeToday, settings, now)) {
    if (!byTrack.has(q.track)) byTrack.set(q.track, [])
    byTrack.get(q.track)!.push(q)
  }
  // Skipped questions are left out of the pool, so the next one in line takes their place.
  const wants = new Map<Track, number>()
  for (const t of TRACKS) {
    // In the week you joined, only count from the day you started.
    const owed = owedBy(weekly[t.id], TRACK_PHASE[t.id], joinedIdx, dayIdx)
    const want = Math.min(dailyCap(weekly[t.id]), Math.max(0, owed - (beforeTodayByTrack.get(t.id) ?? 0)))
    if (want && byTrack.get(t.id)?.length) wants.set(t.id, want)
  }
  // A small weekly pace can leave a day with nothing on it (e.g. 5 a week skips Thursday).
  // Rather than an empty day while the week still has questions left, bring the next one forward.
  if (!wants.size && !startedToday.size) {
    let best: { t: Track; day: number } | null = null
    for (const t of TRACKS) {
      const w = weekly[t.id] ?? 0
      const left = owedBy(w, TRACK_PHASE[t.id], joinedIdx, 6) - (beforeTodayByTrack.get(t.id) ?? 0)
      if (left <= 0 || !byTrack.get(t.id)?.length) continue
      let day = dayIdx + 1
      while (day < 6 && owedBy(w, TRACK_PHASE[t.id], joinedIdx, day) <= (beforeTodayByTrack.get(t.id) ?? 0)) day++
      if (!best || day < best.day) best = { t: t.id, day }
    }
    if (best) wants.set(best.t, 1)
  }
  const perTrack: Question[][] = []
  const leftByTrack = new Map<Track, number>()
  for (const t of TRACKS) {
    const want = wants.get(t.id) ?? 0
    if (!want) continue
    perTrack.push((byTrack.get(t.id) ?? []).slice(0, want))
    // Anything started today in this track (even from Questions) uses up today's share.
    leftByTrack.set(t.id, Math.max(0, want - (startedTodayByTrack.get(t.id) ?? 0)))
  }
  // Interleave tracks so the list mixes subjects, then drop what's already started (order stays put).
  const mixed: Question[] = []
  for (let i = 0; perTrack.some((l) => i < l.length); i++) for (const l of perTrack) if (l[i]) mixed.push(l[i])
  const fresh: Question[] = []
  for (const q of mixed) {
    if (startedToday.has(q.id)) continue
    const left = leftByTrack.get(q.track) ?? 0
    if (left <= 0) continue
    leftByTrack.set(q.track, left - 1)
    fresh.push(q)
  }

  return { due, fresh, newDoneToday, reviewedToday }
}

export interface DayPlan {
  date: Date
  due: { question: Question; card: CardRecord }[]
  fresh: Question[]
  /** Only for today: how many were already done. */
  done: number
}

/**
 * The plan for the next `days` days: reviews that fall due each day plus the new
 * questions each day would introduce. Future new picks are simulated by pretending
 * earlier days' picks were started on their day, so the rotation carries on.
 */
export function projectWeek(questions: Question[], cardList: CardRecord[], settings: Settings, now = new Date(), days = 7): DayPlan[] {
  const today = buildToday(questions, cardList, settings, now)
  const out: DayPlan[] = [{ date: startOfDay(now), due: today.due, fresh: today.fresh, done: today.reviewedToday }]
  const byId = new Map(questions.map((q) => [q.id, q]))
  const hidden = new Set(settings.hiddenIds)
  const plan = planOf(settings)
  let simulated = [...cardList]
  let pending = today.fresh

  for (let i = 1; i < days; i++) {
    const prev = addDays(startOfDay(now), i - 1)
    // Treat yesterday's (simulated) picks as started that day; they won't come due within the week window here.
    simulated = simulated.concat(pending.map((q) => stubCard(q.id, prev)))
    const date = addDays(startOfDay(now), i)
    const { fresh } = buildToday(questions, simulated, settings, new Date(date.getTime() + 12 * 3600e3))
    const due = cardList
      .filter((c) => dayKey(c.due) === dayKey(date) && !hidden.has(c.questionId))
      .map((card) => ({ card, question: byId.get(card.questionId)! }))
      .filter((x) => x.question && plan.has(x.question))
    out.push({ date, due, fresh, done: 0 })
    pending = fresh
  }
  return out
}

function stubCard(questionId: string, day: Date): CardRecord {
  const far = addDays(day, 3650)
  return { questionId, due: far, introducedAt: day, lastReviewedAt: day, reviews: 0, notes: '', fsrs: {} as CardRecord['fsrs'] }
}
