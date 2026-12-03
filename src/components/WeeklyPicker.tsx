import { Minus, Plus } from 'lucide-react'
import type { Track } from '../types'
import { TRACKS } from '../types'
import { MAX_PER_WEEK, formatHours, weeklyMinutes, weeklyTotal, type WeeklyTargets } from '../lib/weekly'
import { Num } from './Num'
import { cx, stagger } from './bits'

/** "How many new questions a week, per track", with a live time estimate. */
export function WeeklyPicker({
  value,
  onChange,
  tracks,
  recommended,
}: {
  value: WeeklyTargets
  onChange: (next: WeeklyTargets) => void
  /** Tracks in the plan; others are hidden. */
  tracks: Track[]
  recommended: WeeklyTargets
}) {
  const shown = TRACKS.filter((t) => tracks.includes(t.id))
  const inPlan = Object.fromEntries(shown.map((t) => [t.id, value[t.id] ?? 0])) as WeeklyTargets
  const set = (t: Track, n: number) => onChange({ ...value, [t]: Math.max(0, Math.min(MAX_PER_WEEK, n)) })
  const isRecommended = shown.every((t) => (value[t.id] ?? 0) === recommended[t.id])
  const total = weeklyTotal(inPlan)
  const minutes = weeklyMinutes(inPlan)

  return (
    <div>
      <ul className="space-y-2">
        {shown.map((t, i) => {
          const n = value[t.id] ?? 0
          return (
            <li key={t.id} className={cx('enter row flex items-center gap-3 p-2.5 pl-3 transition-opacity duration-200', n === 0 && 'opacity-60')} style={stagger(i)}>
              <span className={cx('flex size-9 shrink-0 items-center justify-center rounded-xl text-[11px] font-semibold transition-colors duration-200', n ? 'bg-ink text-lime' : 'border border-zinc-200 bg-white')}>{t.code}</span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block font-medium">
                  <span className="sm:hidden">{t.short}</span>
                  <span className="hidden sm:inline">{t.label}</span>
                </span>
                <span className="block text-xs text-zinc-500">
                  {n ? formatHours(n * t.minutes) : 'Paused'}
                  <span className="hidden sm:inline"> · ~{t.minutes} min each</span>
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1 rounded-xl bg-white p-1 ring-1 ring-zinc-200">
                <button type="button" className="press flex size-8 items-center justify-center rounded-lg hover:bg-zinc-100 disabled:opacity-30" onClick={() => set(t.id, n - 1)} disabled={n <= 0} aria-label={`Fewer ${t.label} questions`}>
                  <Minus className="size-3.5" />
                </button>
                <span className="w-7 text-center text-[17px] font-semibold tabular-nums" aria-live="polite" aria-label={`${n} ${t.label} questions a week`}>
                  <Num value={n} />
                </span>
                <button type="button" className="press flex size-8 items-center justify-center rounded-lg hover:bg-zinc-100 disabled:opacity-30" onClick={() => set(t.id, n + 1)} disabled={n >= MAX_PER_WEEK} aria-label={`More ${t.label} questions`}>
                  <Plus className="size-3.5" />
                </button>
              </span>
              <span className="hidden w-12 text-xs text-zinc-500 sm:block">/ week</span>
            </li>
          )
        })}
      </ul>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-lime/60 px-4 py-3">
        <p className="text-sm">
          <span className="font-semibold">
            <Num value={total} /> new a week
          </span>
          <span className="text-ink/70"> · about {formatHours(minutes)} a week (~{formatHours(Math.round(minutes / 7))} a day), plus reviews</span>
        </p>
        <button type="button" className="btn btn-sm" onClick={() => onChange({ ...value, ...recommended })} disabled={isRecommended}>
          Reset to recommended
        </button>
      </div>
    </div>
  )
}
