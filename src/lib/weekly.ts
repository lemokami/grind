import { startOfDay, startOfWeek } from 'date-fns'
import type { Level, Settings, Track } from '../types'
import { TRACKS } from '../types'

export type WeeklyTargets = Record<Track, number>

/** New questions per week, per track. Heavier tracks (design, AI) are fewer but longer. */
export const WEEKLY_DEFAULTS: Record<Level, WeeklyTargets> = {
  junior: { dsa: 7, frontend: 2, javascript: 2, backend: 1, ai: 1, sql: 2, 'system-design': 1, lld: 1 },
  senior: { dsa: 6, frontend: 2, javascript: 2, backend: 2, ai: 1, sql: 2, 'system-design': 2, lld: 1 },
  staff: { dsa: 5, frontend: 1, javascript: 1, backend: 2, ai: 2, sql: 1, 'system-design': 3, lld: 2 },
}

export const MAX_PER_WEEK = 21

/** Weekly targets in effect: the user's numbers (or level defaults), zero for tracks not in the plan. */
export function weeklyOf(settings: Pick<Settings, 'weekly' | 'level'>, planTracks: Track[]): WeeklyTargets {
  const base = { ...WEEKLY_DEFAULTS[settings.level], ...(settings.weekly ?? {}) }
  const on = new Set(planTracks)
  return Object.fromEntries(TRACKS.map((t) => [t.id, on.has(t.id) ? base[t.id] ?? 0 : 0])) as WeeklyTargets
}

export const weekStartOf = (d: Date) => startOfWeek(d, { weekStartsOn: 1 })

/** Day of the week, Monday = 0 … Sunday = 6. */
export const weekDayIndex = (d: Date) => (d.getDay() + 6) % 7

/**
 * Where in the week each track's questions fall (0 = early, close to 1 = late). Different
 * phases stop every 2-a-week track landing on the same days; the heavy ones (design, AI)
 * lean towards the weekend.
 */
export const TRACK_PHASE: Record<Track, number> = {
  dsa: 0,
  sql: 0.15,
  javascript: 0.3,
  frontend: 0.45,
  backend: 0.6,
  lld: 0.75,
  'system-design': 0.85,
  ai: 0.95,
}

/** The day (Mon = 0 … Sun = 6) the k-th of `perWeek` questions is scheduled for. */
export const slotDay = (k: number, perWeek: number, phase: number) => Math.min(6, Math.floor(((k + phase) * 7) / perWeek))

/** How many of a track's weekly questions should be started by the end of `dayIdx`. */
export function dueByDay(perWeek: number, dayIdx: number, phase = 0) {
  let n = 0
  for (let k = 0; k < perWeek; k++) if (slotDay(k, perWeek, phase) <= dayIdx) n++
  return n
}

/** Day of this week you joined (0 if you joined before this week). The first week only counts from then. */
export function joinedDayIndex(settings: Pick<Settings, 'createdAt'>, now: Date) {
  const weekStart = weekStartOf(now)
  const joined = settings.createdAt ? startOfDay(new Date(settings.createdAt)) : weekStart
  return joined > weekStart ? Math.min(weekDayIndex(now), weekDayIndex(joined)) : 0
}

/** A track's share of the week from the day you joined up to the end of `dayIdx`. */
export function owedBy(perWeek: number, phase: number, joinedIdx: number, dayIdx: number) {
  return dueByDay(perWeek, dayIdx, phase) - (joinedIdx > 0 ? dueByDay(perWeek, joinedIdx - 1, phase) : 0)
}

/** What's actually on for this whole week, per track (smaller in the week you joined). */
export function thisWeekTargets(weekly: WeeklyTargets, settings: Pick<Settings, 'createdAt'>, now: Date): WeeklyTargets {
  const j = joinedDayIndex(settings, now)
  return Object.fromEntries(TRACKS.map((t) => [t.id, owedBy(weekly[t.id] ?? 0, TRACK_PHASE[t.id], j, 6)])) as WeeklyTargets
}

/** Never pile up more than this many new questions for one track on one day (catch-up after missed days). */
export const dailyCap = (perWeek: number) => Math.max(2, Math.ceil(perWeek / 7) * 2)

export const weeklyMinutes = (w: WeeklyTargets) => TRACKS.reduce((sum, t) => sum + (w[t.id] ?? 0) * t.minutes, 0)
export const weeklyTotal = (w: WeeklyTargets) => TRACKS.reduce((sum, t) => sum + (w[t.id] ?? 0), 0)

export function formatHours(min: number) {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = Math.round((min % 60) / 15) * 15
  return m === 60 ? `${h + 1}h` : m ? `${h}h ${m}m` : `${h}h`
}
