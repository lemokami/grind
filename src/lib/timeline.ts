import type { CardRecord, Question, Settings, Track } from '../types'
import { SETS, SET_BY_ID, planOf } from '../data/sets'
import { addDays, dayKey, parseDay, startOfDay } from './dates'
import { weeklyOf } from './weekly'

export interface PlanBar {
  /** Question set id. */
  id: string
  track: Track
  label: string
  description: string
  total: number
  started: number
  /** First day of the window. */
  start: Date
  /** Day after the last day of the window. */
  end: Date
  /** Moved by the user on the timeline (otherwise laid out automatically). */
  pinned: boolean
  /** Track has a weekly pace of 0, so nothing new comes from it. */
  paused: boolean
}

export interface PlanLane {
  track: Track
  perWeek: number
  bars: PlanBar[]
}

/** Sets of a track in the order they're worked through: target-company sets first, then curated order. */
function orderedSets(track: Track, sets: Set<string>, companies: string[]) {
  return SETS.filter((s) => s.track === track && (s.auto ? companies.length > 0 : sets.has(s.id))).sort((a, b) => Number(!!b.auto) - Number(!!a.auto))
}

/**
 * Lay the plan out over time. Each track works through its sets one after another at its
 * weekly pace, starting today. Sets the user dragged keep their dates.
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
    let cursor = today
    const bars: PlanBar[] = []
    for (const s of orderedSets(track, plan.sets, settings.companies ?? [])) {
      const qs = bySet.get(s.id)
      if (!qs?.length) continue
      const startedDays = qs.map((q) => cards.get(q.id)?.introducedAt).filter((d): d is Date => !!d).map((d) => startOfDay(d).getTime())
      const started = startedDays.length
      const remaining = qs.length - started
      const pin = settings.schedule?.[s.id]
      const base = { id: s.id, track, label: s.label, description: s.description, total: qs.length, started, paused: perWeek === 0 }
      const days = perWeek ? Math.max(1, Math.ceil((remaining * 7) / perWeek)) : 7
      if (pin && remaining > 0) {
        const start = parseDay(pin.start)
        const end = addDays(start, days)
        bars.push({ ...base, start, end, pinned: true })
        // Sets after a moved one queue up behind it, like a chain.
        if (perWeek && end > cursor) cursor = end
        continue
      }
      const firstStarted = started ? new Date(Math.min(...startedDays)) : null
      if (remaining === 0) {
        bars.push({ ...base, start: firstStarted!, end: addDays(new Date(Math.max(...startedDays)), 1), pinned: false })
        continue
      }
      const end = addDays(cursor, days)
      bars.push({ ...base, start: firstStarted && firstStarted < cursor ? firstStarted : cursor, end, pinned: false })
      if (perWeek) cursor = end
    }
    return { track, perWeek, bars }
  })
}

/** When each set opens: set id → first day. Questions from a set that hasn't opened yet aren't given as new. */
export function setStarts(lanes: PlanLane[]) {
  const m = new Map<string, Date>()
  for (const l of lanes) for (const b of l.bars) m.set(b.id, b.start)
  return m
}

/** Move a set on the timeline: it opens on `start`. Its length always follows your weekly pace. */
export function pinBar(settings: Settings, id: string, start: Date): Settings['schedule'] {
  return { ...(settings.schedule ?? {}), [id]: { start: dayKey(start) } }
}

export function unpinBar(settings: Settings, id: string): Settings['schedule'] {
  const next = { ...(settings.schedule ?? {}) }
  delete next[id]
  return next
}

export const setLabel = (id: string) => SET_BY_ID.get(id)?.label ?? id
