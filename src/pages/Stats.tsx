import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Duration, Num } from '../components/Num'
import { format } from 'date-fns'
import type { AppData } from '../hooks/useAppData'
import { LISTS } from '../data'
import { listProgress, longestStreak, reviewsByDay, streak, trackProgress, upcomingLoad, type Progress } from '../lib/stats'
import { addDays, dayKey, startOfDay } from '../lib/dates'
import { PageHeader, stagger, trackLabel } from '../components/bits'

// Single-hue sequential ramp (brand violet), light → dark. Level 0 = no activity.
const HEAT = ['bg-zinc-100', 'bg-[#d9d1fc]', 'bg-[#a693f5]', 'bg-brand', 'bg-[#1d0870]']

function Tile({ label, value, sub, lime }: { label: string; value: ReactNode; sub?: string; lime?: boolean }) {
  return (
    <div className={lime ? 'rounded-2xl border border-dashed border-ink bg-lime p-5' : 'dashed p-5'}>
      <div className="truncate text-[15px] text-zinc-700">{label}</div>
      <div className="mt-6 text-[40px] font-semibold leading-none tracking-tight tabular-nums">{value}</div>
      {sub && <div className="mt-2 truncate text-sm text-zinc-500">{sub}</div>}
    </div>
  )
}

function ProgressBars({ rows, labelOf }: { rows: Progress[]; labelOf: (k: string) => string }) {
  return (
    <ul className="space-y-3">
      {rows.map((r, i) => {
        const pct = (n: number) => (r.total ? (n / r.total) * 100 : 0)
        return (
          <li key={r.key}>
            <div className="flex justify-between text-sm">
              <span className="font-medium">{labelOf(r.key)}</span>
              <span className="tabular-nums text-zinc-500">
                {r.started}/{r.total} started · {r.mastered} mastered
              </span>
            </div>
            <div className="mt-2 flex h-2 gap-0.5 overflow-hidden rounded-full bg-zinc-100" role="img" aria-label={`${r.started} of ${r.total} started, ${r.mastered} mastered`}>
              <div className="grow-x rounded-full bg-ink" style={{ width: `${pct(r.mastered)}%`, ...stagger(i) }} />
              <div className="grow-x rounded-full bg-brand/45" style={{ width: `${pct(r.started - r.mastered)}%`, ...stagger(i) }} />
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
      <section className="panel p-6 sm:p-7">
      <PageHeader title="Stats" sub="How your practice is going" />

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile lime label="Current streak" value={<Num value={streak(byDay)} suffix="d" rollUp />} sub={`best ${longestStreak(byDay)}d`} />
        <Tile label="Reviews" value={<Num value={reviews.length} rollUp />} sub={`${byDay.get(dayKey(today)) ?? 0} today`} />
        <Tile label="Started" value={<Num value={cards.length} rollUp />} />
        <Tile label="Time logged" value={<Duration minutes={totalMinutes} rollUp />} sub="via the timer" />
      </div>
      </section>

      <section className="panel p-6 sm:p-7">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[22px] font-semibold tracking-tight">Activity (last 26 weeks)</h2>
          <span className="text-xs text-zinc-500 tabular-nums">{hover ?? 'Hover a day'}</span>
        </div>
        <div ref={heatRef} className="mt-3 overflow-x-auto pb-1">
          <div className="grid w-max grid-flow-col grid-rows-7 gap-[3px]" onMouseLeave={() => setHover(null)}>
            {cells.map((d) => {
              const n = byDay.get(dayKey(d)) ?? 0
              const label = `${format(d, 'EEE d MMM')}: ${n} review${n === 1 ? '' : 's'}`
              return <div key={d.toISOString()} title={label} aria-label={label} onMouseEnter={() => setHover(label)} className={`size-3 rounded-[4px] ${HEAT[levelOf(n)]}`} />
            })}
          </div>
        </div>
        <div className="mt-2 flex items-center gap-1 text-[11px] text-zinc-500">
          Less {HEAT.map((c) => <span key={c} className={`size-3 rounded-[4px] ${c}`} />)} More
        </div>
      </section>

      <section className="panel p-6 sm:p-7">
        <h2 className="text-[22px] font-semibold tracking-tight">Reviews due, next 14 days</h2>
        <p className="text-xs text-zinc-500">Overdue cards are counted on today.</p>
        <div className="mt-5 flex h-40 items-end gap-2" role="img" aria-label="Bar chart of reviews due per day for the next 14 days">
          {load.map((l, i) => (
            <div key={i} className="group relative flex h-full flex-1 flex-col items-center justify-end" title={`${format(l.date, 'EEE d MMM')}: ${l.count} due`}>
              <span className="mb-1 text-[10px] tabular-nums text-zinc-500 opacity-0 group-hover:opacity-100">{l.count}</span>
              <div className={`w-full origin-bottom rounded-t-[6px] ${i === 0 ? 'bg-brand' : 'bg-ink'} transition-opacity group-hover:opacity-80`} style={{ height: `${(l.count / maxLoad) * 85}%`, minHeight: l.count ? 2 : 0 }} />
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
        <section className="panel p-6 sm:p-7">
          <h2 className="mb-1 text-[22px] font-semibold tracking-tight">By track</h2>
          <p className="mb-3 text-xs text-zinc-500">Pool up to your level ({settings.level}). Mastered = next review ≥ 21 days out.</p>
          <ProgressBars rows={tracks} labelOf={trackLabel} />
        </section>
        <section className="panel p-6 sm:p-7">
          <h2 className="mb-3 text-[22px] font-semibold tracking-tight">By list</h2>
          <ProgressBars rows={lists} labelOf={(k) => LISTS[k] ?? k} />
        </section>
      </div>
    </div>
  )
}
