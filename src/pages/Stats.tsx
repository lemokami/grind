import { useEffect, useMemo, useRef, useState } from 'react'
import { format } from 'date-fns'
import type { AppData } from '../hooks/useAppData'
import { LISTS } from '../data'
import { listProgress, longestStreak, reviewsByDay, streak, trackProgress, upcomingLoad, type Progress } from '../lib/stats'
import { addDays, dayKey, startOfDay } from '../lib/dates'
import { trackLabel } from '../components/bits'

// Single-hue sequential ramp (emerald), light → dark. Level 0 = no activity.
const HEAT = ['bg-zinc-200 dark:bg-zinc-800', 'bg-emerald-200 dark:bg-emerald-900', 'bg-emerald-400 dark:bg-emerald-700', 'bg-emerald-600 dark:bg-emerald-500', 'bg-emerald-800 dark:bg-emerald-300']

function Tile({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="card p-4">
      <div className="label">{label}</div>
      <div className="mt-1 text-3xl font-bold tabular-nums">{value}</div>
      {sub && <div className="text-xs text-zinc-500">{sub}</div>}
    </div>
  )
}

function ProgressBars({ rows, labelOf }: { rows: Progress[]; labelOf: (k: string) => string }) {
  return (
    <ul className="space-y-3">
      {rows.map((r) => {
        const pct = (n: number) => (r.total ? (n / r.total) * 100 : 0)
        return (
          <li key={r.key}>
            <div className="flex justify-between text-sm">
              <span className="font-medium">{labelOf(r.key)}</span>
              <span className="tabular-nums text-zinc-500">
                {r.started}/{r.total} started · {r.mastered} mastered
              </span>
            </div>
            <div className="mt-1 flex h-2 gap-0.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800" role="img" aria-label={`${r.started} of ${r.total} started, ${r.mastered} mastered`}>
              <div className="rounded-full bg-emerald-600 dark:bg-emerald-400" style={{ width: `${pct(r.mastered)}%` }} />
              <div className="rounded-full bg-emerald-300 dark:bg-emerald-800" style={{ width: `${pct(r.started - r.mastered)}%` }} />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export function Stats({ data }: { data: AppData }) {
  const { reviews, cards, questions, settings } = data
  const [hover, setHover] = useState<string | null>(null)
  const heatRef = useRef<HTMLDivElement>(null)
  // Start the heatmap scrolled to today on narrow screens.
  useEffect(() => {
    if (heatRef.current) heatRef.current.scrollLeft = heatRef.current.scrollWidth
  }, [])
  const byDay = useMemo(() => reviewsByDay(reviews), [reviews])
  const load = useMemo(() => upcomingLoad(cards, new Set(settings.hiddenIds)), [cards, settings.hiddenIds])
  const tracks = useMemo(() => trackProgress(questions, cards, settings), [questions, cards, settings])
  const lists = useMemo(() => listProgress(questions, cards, Object.keys(LISTS)).filter((p) => p.total > 0), [questions, cards])
  const totalMinutes = Math.round(reviews.reduce((s, r) => s + (r.durationSec ?? 0), 0) / 60)

  // 26-week heatmap, columns = weeks (Sun-start), rows = weekday.
  const weeks = 26
  const today = startOfDay(new Date())
  const start = addDays(today, -(weeks * 7 - 1) - today.getDay())
  const cells = Array.from({ length: weeks * 7 + today.getDay() + 1 }, (_, i) => addDays(start, i))
  const max = Math.max(1, ...byDay.values())
  const levelOf = (n: number) => (n === 0 ? 0 : Math.min(4, Math.ceil((n / max) * 4)))
  const maxLoad = Math.max(1, ...load.map((l) => l.count))

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Stats</h1>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Current streak" value={`${streak(byDay)}d`} sub={`best ${longestStreak(byDay)}d`} />
        <Tile label="Reviews" value={reviews.length} sub={`${byDay.get(dayKey(today)) ?? 0} today`} />
        <Tile label="Questions started" value={cards.length} />
        <Tile label="Time logged" value={totalMinutes >= 120 ? `${Math.round(totalMinutes / 60)}h` : `${totalMinutes}m`} sub="from the review timer" />
      </div>

      <section className="card p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">Activity (last 26 weeks)</h2>
          <span className="text-xs text-zinc-500 tabular-nums">{hover ?? 'Hover a day'}</span>
        </div>
        <div ref={heatRef} className="mt-3 overflow-x-auto pb-1">
          <div className="grid w-max grid-flow-col grid-rows-7 gap-[3px]" onMouseLeave={() => setHover(null)}>
            {cells.map((d) => {
              const n = byDay.get(dayKey(d)) ?? 0
              const label = `${format(d, 'EEE d MMM')}: ${n} review${n === 1 ? '' : 's'}`
              return <div key={d.toISOString()} title={label} aria-label={label} onMouseEnter={() => setHover(label)} className={`size-3 rounded-[3px] ${HEAT[levelOf(n)]}`} />
            })}
          </div>
        </div>
        <div className="mt-2 flex items-center gap-1 text-[11px] text-zinc-500">
          Less {HEAT.map((c) => <span key={c} className={`size-3 rounded-[3px] ${c}`} />)} More
        </div>
      </section>

      <section className="card p-4">
        <h2 className="font-semibold">Reviews due, next 14 days</h2>
        <p className="text-xs text-zinc-500">Overdue cards are counted on today.</p>
        <div className="mt-4 flex h-36 items-end gap-1.5" role="img" aria-label="Bar chart of reviews due per day for the next 14 days">
          {load.map((l, i) => (
            <div key={i} className="group relative flex h-full flex-1 flex-col items-center justify-end" title={`${format(l.date, 'EEE d MMM')}: ${l.count} due`}>
              <span className="mb-1 text-[10px] tabular-nums text-zinc-500 opacity-0 group-hover:opacity-100">{l.count}</span>
              <div className="w-full rounded-t-[4px] bg-emerald-600 group-hover:bg-emerald-700 dark:bg-emerald-400" style={{ height: `${(l.count / maxLoad) * 85}%`, minHeight: l.count ? 2 : 0 }} />
              <span className="mt-1 text-[10px] text-zinc-500">{i === 0 ? 'Today' : format(l.date, 'EEEEE')}</span>
            </div>
          ))}
        </div>
        <table className="sr-only">
          <tbody>
            {load.map((l) => (
              <tr key={l.date.toISOString()}>
                <td>{format(l.date, 'yyyy-MM-dd')}</td>
                <td>{l.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="card p-4">
          <h2 className="mb-1 font-semibold">By track</h2>
          <p className="mb-3 text-xs text-zinc-500">Pool up to your level ({settings.level}). Mastered = next review ≥ 21 days out.</p>
          <ProgressBars rows={tracks} labelOf={trackLabel} />
        </section>
        <section className="card p-4">
          <h2 className="mb-3 font-semibold">By list</h2>
          <ProgressBars rows={lists} labelOf={(k) => LISTS[k] ?? k} />
        </section>
      </div>
    </div>
  )
}
