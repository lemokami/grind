import type { CardRecord, Question, Settings, Track } from '../types'
import { TRACKS } from '../types'
import { SETS, planOf } from '../data/sets'
import { addDays, dayKey, parseDay, startOfDay } from './dates'
import { weeklyOf } from './weekly'

/** One question set inside a track's bar. */
export interface PlanSegment {
  /** Question set id. */
  id: string
  label: string
  description: string
  total: number
  started: number
  /** First day of the window. */
  start: Date
  /** Day after the last day of the window. */
  end: Date
}

/** One row on the timeline: a whole track, with its sets drawn inside it in the order they're worked through. */
export interface PlanLane {
  track: Track
  perWeek: number
  total: number
  started: number
  /** Day new questions from this track start coming (today unless you moved it later). */
  opens: Date
  /** Earliest day of the bar (may be in the past if you've already started). */
  start: Date
  /** Day after the last day of the bar. */
  end: Date
  /** Moved by the user on the timeline (otherwise it starts today). */
  pinned: boolean
  /** Weekly pace of 0, so nothing new comes from it. */
  paused: boolean
  segments: PlanSegment[]
}

const TRACK_IDS = new Set<string>(TRACKS.map((t) => t.id))

/** Sets of a track in the order they're worked through: target-company sets first, then curated order. */
export function orderedSets(track: Track, sets: Set<string>, companies: string[]) {
  return SETS.filter((s) => s.track === track && (s.auto ? companies.length > 0 : sets.has(s.id))).sort((a, b) => Number(!!b.auto) - Number(!!a.auto))
}

/** The day a track was moved to, if it was. Older saves keyed moves by set; those are ignored. */
export function trackPin(settings: Settings, track: Track): Date | null {
  const pin = settings.schedule?.[track]
  return pin ? parseDay(pin.start) : null
}

/**
 * Lay the plan out over time: one bar per track. A track works through its sets one after
 * another at its weekly pace, starting today, or on the day you dragged it to.
 */
export function buildPlan(questions: Question[], cards: Map<string, CardRecord>, settings: Settings, now = new Date()): PlanLane[] {
  const plan = planOf(settings)
  const weekly = weeklyOf(settings, plan.tracks)
  const hidden = new Set(settings.hiddenIds)
  const today = startOfDay(now)
  const bySet = new Map<string, Question[]>()
  for (const q of questions) {
    if (!q.set || q.custom || !plan.has(q)) continue
    if (hidden.has(q.id) && !cards.has(q.id)) continue
    ;(bySet.get(q.set) ?? bySet.set(q.set, []).get(q.set)!).push(q)
  }

  return plan.tracks.map((track) => {
    const perWeek = weekly[track] ?? 0
    const pin = trackPin(settings, track)
    const opens = pin && pin > today ? pin : today
    let cursor = opens
    const segments: PlanSegment[] = []
    for (const s of orderedSets(track, plan.sets, settings.companies ?? [])) {
      const qs = bySet.get(s.id)
      if (!qs?.length) continue
      const startedDays = qs.map((q) => cards.get(q.id)?.introducedAt).filter((d): d is Date => !!d).map((d) => startOfDay(d).getTime())
      const started = startedDays.length
      const remaining = qs.length - started
      const base = { id: s.id, label: s.label, description: s.description, total: qs.length, started }
      const firstStarted = started ? new Date(Math.min(...startedDays)) : null
      if (remaining === 0) {
        segments.push({ ...base, start: firstStarted!, end: addDays(new Date(Math.max(...startedDays)), 1) })
        continue
      }
      const days = perWeek ? Math.max(1, Math.ceil((remaining * 7) / perWeek)) : 7
      const end = addDays(cursor, days)
      segments.push({ ...base, start: firstStarted && firstStarted < cursor ? firstStarted : cursor, end })
      cursor = end
    }
    const total = segments.reduce((n, s) => n + s.total, 0)
    const started = segments.reduce((n, s) => n + s.started, 0)
    const start = segments.reduce((m, s) => (s.start < m ? s.start : m), opens)
    const end = segments.reduce((m, s) => (s.end > m ? s.end : m), addDays(opens, 1))
    return { track, perWeek, total, started, opens, start, end, pinned: !!pin && started < total, paused: perWeek === 0, segments }
  })
}

/** When each track opens: track → first day new questions come from it. */
export function trackOpens(lanes: PlanLane[]) {
  return new Map<Track, Date>(lanes.map((l) => [l.track, l.opens]))
}

/** Rank of each set within its track (0 = worked through first). */
export function setRanks(settings: Settings) {
  const plan = planOf(settings)
  const m = new Map<string, number>()
  for (const t of plan.tracks) orderedSets(t, plan.sets, settings.companies ?? []).forEach((s, i) => m.set(s.id, i))
  return m
}

/** Keep only per-track moves (drops older per-set ones). */
function trackKeys(schedule: Settings['schedule']) {
  return Object.fromEntries(Object.entries(schedule ?? {}).filter(([k]) => TRACK_IDS.has(k)))
}

/** Move a track on the timeline: new questions from it start on `start`. Its length follows your weekly pace. */
export function pinTrack(settings: Settings, track: Track, start: Date): Settings['schedule'] {
  return { ...trackKeys(settings.schedule), [track]: { start: dayKey(start) } }
}

export function unpinTrack(settings: Settings, track: Track): Settings['schedule'] {
  const next = trackKeys(settings.schedule)
  delete next[track]
  return next
}

/** How many tracks were moved by hand. */
export const pinnedCount = (settings: Settings) => Object.keys(trackKeys(settings.schedule)).length
