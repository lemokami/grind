import { addDays, differenceInCalendarDays, format, startOfDay } from 'date-fns'

export const DAY_MS = 86_400_000

/** Local calendar day key, e.g. "2026-12-02". */
export const dayKey = (d: Date) => format(d, 'yyyy-MM-dd')

export const endOfToday = (now: Date) => addDays(startOfDay(now), 1)

export const daysBetween = (from: Date, to: Date) => differenceInCalendarDays(to, from)

/** Human "in 3d" / "in 2mo" style label for an interval in days. */
export function formatInterval(days: number): string {
  if (days <= 0) return 'today'
  if (days === 1) return '1d'
  if (days < 30) return `${days}d`
  const months = days / 30
  return `${months >= 10 ? Math.round(months) : Math.round(months * 10) / 10}mo`
}

export { addDays, startOfDay }

/** Local midnight of a yyyy-MM-dd day key. */
export function parseDay(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}
