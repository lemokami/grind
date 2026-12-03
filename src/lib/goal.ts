import type { Settings } from '../types'
import { daysBetween, parseDay, startOfDay } from './dates'

/** Time-a-day choices, in minutes. */
export const DAILY_OPTIONS = [30, 60, 90, 120, 180] as const

export const formatDaily = (min: number) => (min < 60 ? `${min} min` : `${min / 60} ${min === 60 ? 'hr' : 'hrs'}`)

export { paceFor, REVIEW_SHARE } from './weekly'

/** Whole days from today to the interview (0 = today), or null without a date. */
export function daysToInterview(settings: Pick<Settings, 'interviewDate'>, now = new Date()) {
  if (!settings.interviewDate) return null
  return daysBetween(startOfDay(now), parseDay(settings.interviewDate))
}

/** Interview-date presets for onboarding. */
export const INTERVIEW_PRESETS = [
  { id: '2w', label: 'In about 2 weeks', days: 14 },
  { id: '1m', label: 'In about a month', days: 30 },
  { id: '2m', label: 'In 2 to 3 months', days: 75 },
  { id: '6m', label: 'In 6 months or so', days: 180 },
] as const
