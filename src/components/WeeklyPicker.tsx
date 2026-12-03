import { Minus, Plus, RotateCcw } from 'lucide-react'
import type { Track } from '../types'
import { TRACKS } from '../types'
import { MAX_PER_WEEK, formatHours, weeklyMinutes, weeklyTotal, type WeeklyTargets } from '../lib/weekly'
import { Num } from './Num'
import { cx, stagger } from './bits'

/**
 * "How many new questions a week, per track" as a row of chips: [−] 5 DSA [+].
 * A track at 0 is paused (shown struck through). Live time estimate underneath.
 */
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
  const isRecommended = shown.every((t) => (value[t.id] ?? 0) === (recommended[t.id] ?? 0))
  const total = weeklyTotal(inPlan)
  const minutes = weeklyMinutes(inPlan)

  return (
    <div>
      <ul className="flex flex-wrap gap-2">
        {shown.map((t, i) => {
          const n = value[t.id] ?? 0
          return (
            <li
              key={t.id}
              style={stagger(i)}
              title={n ? `${t.label}: ${n} new a week, about ${formatHours(n * t.minutes)}` : `${t.label}: paused`}
              className={cx('enter flex items-center rounded-xl bg-white p-0.5 ring-1 transition-[box-shadow,opacity] duration-200', n ? 'ring-zinc-200' : 'bg-white/60 ring-zinc-200')}
            >
              <button type="button" className="press flex size-7 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-ink disabled:opacity-30" onClick={() => set(t.id, n - 1)} disabled={n <= 0} aria-label={`Fewer ${t.label} questions`}>
                <Minus className="size-3.5" />
              </button>
              <span className="flex items-baseline gap-1 px-1 text-sm" aria-live="polite" aria-label={`${n} ${t.label} questions a week`}>
                {n > 0 && (
                  <span className="font-semibold tabular-nums">
                    <Num value={n} />
                  </span>
                )}
                <span className={cx(!n && 'text-zinc-400 line-through')}>{t.short}</span>
              </span>
              <button type="button" className="press flex size-7 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-ink disabled:opacity-30" onClick={() => set(t.id, n + 1)} disabled={n >= MAX_PER_WEEK} aria-label={`More ${t.label} questions`}>
                <Plus className="size-3.5" />
              </button>
            </li>
          )
        })}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span>
          <span className="font-semibold">
            <Num value={total} /> new a week
          </span>
          <span className="text-zinc-500"> · about {formatHours(minutes)} (~{formatHours(Math.round(minutes / 7))} a day), plus reviews</span>
        </span>
        {!isRecommended && (
          <button type="button" className="press inline-flex items-center gap-1 font-medium text-brand hover:underline" onClick={() => onChange({ ...value, ...recommended })}>
            <RotateCcw className="size-3.5" /> Reset to suggested
          </button>
        )}
      </div>
    </div>
  )
}
