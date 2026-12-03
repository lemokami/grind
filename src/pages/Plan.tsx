import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { Link } from 'react-router'
import { format, startOfMonth, addMonths } from 'date-fns'
import { Check, GripVertical, RotateCcw } from 'lucide-react'
import type { AppData } from '../hooks/useAppData'
import { TRACKS, type Settings, type Track } from '../types'
import { saveSettings } from '../db/db'
import { buildPlan, pinBar, unpinBar, type PlanBar } from '../lib/timeline'
import { addDays, daysBetween, parseDay, startOfDay } from '../lib/dates'
import { weekStartOf } from '../lib/weekly'
import { daysToInterview, formatDaily } from '../lib/goal'
import { PageHeader, cx } from '../components/bits'
import { toast } from '../components/Toast'
import { TimelineCredit } from '../components/Credit'

/** Bar colours per track: soft fill, progress fill, text. Written out so Tailwind keeps them. */
const COLORS: Record<Track, { soft: string; strong: string; text: string; ring: string }> = {
  dsa: { soft: 'bg-violet-200', strong: 'bg-violet-500', text: 'text-violet-950', ring: 'ring-violet-500' },
  frontend: { soft: 'bg-sky-200', strong: 'bg-sky-500', text: 'text-sky-950', ring: 'ring-sky-500' },
  javascript: { soft: 'bg-amber-200', strong: 'bg-amber-400', text: 'text-amber-950', ring: 'ring-amber-500' },
  backend: { soft: 'bg-teal-200', strong: 'bg-teal-500', text: 'text-teal-950', ring: 'ring-teal-500' },
  ai: { soft: 'bg-pink-200', strong: 'bg-pink-500', text: 'text-pink-950', ring: 'ring-pink-500' },
  sql: { soft: 'bg-emerald-200', strong: 'bg-emerald-500', text: 'text-emerald-950', ring: 'ring-emerald-500' },
  'system-design': { soft: 'bg-orange-200', strong: 'bg-orange-500', text: 'text-orange-950', ring: 'ring-orange-500' },
  lld: { soft: 'bg-indigo-200', strong: 'bg-indigo-500', text: 'text-indigo-950', ring: 'ring-indigo-500' },
}

const DAY = 7 // px per day
const ROW = 52
const LEFT = 'w-[164px] sm:w-[260px]'

interface Drag {
  id: string
  /** Pointer x and scroll position when the drag started. */
  x0: number
  scroll0: number
  /** Last pointer x, for auto-scroll. */
  x: number
  start0: Date
  /** Earliest day it can move to: today, or where it already is if that's earlier (a set you've started). */
  min: Date
  shift: number
  moved: boolean
}

const MAX_AHEAD = 730

export function PlanPage({ data }: { data: AppData }) {
  const { questions, cardById, settings } = data
  const now = new Date()
  const today = startOfDay(now)
  // Schedule shown while dragging, and until the saved one comes back (so bars don't snap back).
  const [preview, setPreview] = useState<Settings['schedule'] | null>(null)
  useEffect(() => setPreview(null), [settings.schedule])
  const lanes = useMemo(() => buildPlan(questions, cardById, preview ? { ...settings, schedule: preview } : settings, now), [questions, cardById, settings, preview]) // eslint-disable-line react-hooks/exhaustive-deps
  const [drag, setDrag] = useState<Drag | null>(null)
  const dragRef = useRef<Drag | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const raf = useRef(0)

  const interview = settings.interviewDate ? parseDay(settings.interviewDate) : null
  const daysLeft = daysToInterview(settings, now)
  const allBars = lanes.flatMap((l) => l.bars)

  // Visible range. The start only depends on what you've already started (never on moves), so
  // dragging can't shift the whole timeline under the pointer. Capped at two years ahead.
  const firstStarted = allBars.filter((b) => b.started > 0).reduce((m, b) => (b.start < m ? b.start : m), today)
  const rangeStart = weekStartOf(addDays(firstStarted < addDays(today, -28) ? addDays(today, -28) : firstStarted, -7))
  const latest = allBars.reduce((m, b) => (b.end > m ? b.end : m), interview ? addDays(interview, 7) : addDays(today, 84))
  const rangeEnd = addDays(weekStartOf(latest > addDays(today, MAX_AHEAD) ? addDays(today, MAX_AHEAD) : latest), 14)
  const totalDays = daysBetween(rangeStart, rangeEnd)
  const width = totalDays * DAY
  const x = (d: Date) => daysBetween(rangeStart, d) * DAY

  const months = useMemo(() => {
    const out: Date[] = []
    for (let m = startOfMonth(rangeStart); m < rangeEnd; m = addMonths(m, 1)) out.push(m)
    return out
  }, [rangeStart.getTime(), rangeEnd.getTime()]) // eslint-disable-line react-hooks/exhaustive-deps
  const weeks = useMemo(() => Array.from({ length: Math.ceil(totalDays / 7) }, (_, i) => addDays(rangeStart, i * 7)), [rangeStart.getTime(), totalDays]) // eslint-disable-line react-hooks/exhaustive-deps

  const pinnedCount = Object.keys(settings.schedule ?? {}).length
  const lateBars = interview ? allBars.filter((b) => b.started < b.total && b.start >= interview) : []

  // ---- dragging: move a set to change the day it opens ----
  const clampStart = (d: Drag, shift: number) => {
    const start = addDays(d.start0, shift)
    if (start < d.min) return d.min
    const max = addDays(today, MAX_AHEAD)
    return start > max ? max : start
  }
  const update = (clientX: number) => {
    const d = dragRef.current
    if (!d) return
    const el = scroller.current!
    const dx = clientX - d.x0 + (el.scrollLeft - d.scroll0)
    const start = clampStart(d, Math.round(dx / DAY))
    const shift = daysBetween(d.start0, start)
    const moved = d.moved || Math.abs(clientX - d.x0) > 3 || el.scrollLeft !== d.scroll0
    if (shift === d.shift && moved === d.moved && clientX === d.x) return
    const next = { ...d, x: clientX, shift, moved }
    dragRef.current = next
    setDrag(next)
    if (moved) setPreview(pinBar(settings, d.id, start))
  }
  // While dragging near either edge, scroll the timeline so you can reach any date.
  const autoScroll = () => {
    const d = dragRef.current
    const el = scroller.current
    if (!d || !el) return
    const r = el.getBoundingClientRect()
    const labels = el.querySelector<HTMLElement>('[role=rowheader]')?.offsetWidth ?? 0
    const edge = 56
    const leftEdge = r.left + labels
    let v = 0
    if (d.x > r.right - edge) v = Math.min(24, ((d.x - (r.right - edge)) / edge) * 24)
    else if (d.x < leftEdge + edge) v = -Math.min(24, ((leftEdge + edge - d.x) / edge) * 24)
    if (v) {
      el.scrollLeft += v
      update(d.x)
    }
    raf.current = requestAnimationFrame(autoScroll)
  }
  const endDrag = () => {
    cancelAnimationFrame(raf.current)
    dragRef.current = null
    setDrag(null)
  }
  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  const onDown = (e: ReactPointerEvent, b: PlanBar) => {
    if (b.started >= b.total || e.button !== 0) return
    e.preventDefault()
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Pointer already gone (e.g. synthetic events); dragging still works while it's over the bar.
    }
    const d: Drag = { id: b.id, x0: e.clientX, x: e.clientX, scroll0: scroller.current!.scrollLeft, start0: b.start, min: b.start < today ? b.start : today, shift: 0, moved: false }
    dragRef.current = d
    setDrag(d)
    raf.current = requestAnimationFrame(autoScroll)
  }
  const onUp = async (b: PlanBar) => {
    const d = dragRef.current
    endDrag()
    if (!d || !d.moved || !d.shift) {
      setPreview(null)
      return
    }
    const prev = settings.schedule ?? {}
    const start = addDays(d.start0, d.shift)
    await saveSettings({ schedule: pinBar(settings, b.id, start) })
    toast(`${b.label} now starts ${format(start, 'EEE d MMM')}`, start > today ? 'No new questions from it until then.' : 'It’s open now.', {
      label: 'Undo',
      onClick: () => saveSettings({ schedule: prev }),
    })
  }
  const nudge = async (b: PlanBar, days: number) => {
    if (b.started >= b.total) return
    const min = b.start < today ? b.start : today
    const start = addDays(b.start, days)
    await saveSettings({ schedule: pinBar(settings, b.id, start < min ? min : start) })
  }

  return (
    <div className="space-y-6">
      <section className="panel p-5 sm:p-8">
        <PageHeader
          title="Your plan"
          sub={
            <>
              {interview ? (
                <>
                  Interview on <span className="font-medium text-ink">{format(interview, 'EEE d MMM')}</span>
                  {daysLeft != null && daysLeft >= 0 ? ` · ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} to go` : ''}
                </>
              ) : (
                'No interview date set'
              )}
              {` · ${formatDaily(settings.dailyMinutes ?? 60)} a day`}
            </>
          }
        >
          {pinnedCount > 0 && (
            <button className="btn" onClick={() => saveSettings({ schedule: {} })}>
              <RotateCcw className="size-4" /> Reset all moves
            </button>
          )}
          <Link to="/settings#goal" className="btn">
            Change goal
          </Link>
        </PageHeader>
        <p className="mt-4 max-w-2xl text-[15px] text-zinc-600">
          Each bar is a set of questions. Drag one to choose when it starts; its length follows your weekly pace. New questions only come from sets that have started, so park the ones you want later.
        </p>
        {lateBars.length > 0 && (
          <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {lateBars.length === 1 ? `${lateBars[0].label} starts` : `${lateBars.length} sets start`} after your interview. The core sets come first, so that's fine; drag one earlier if you need it, or add time a day.
          </p>
        )}
      </section>

      <section className="panel overflow-hidden p-0">
        <div ref={scroller} className="overflow-x-auto overscroll-x-contain" role="grid" aria-label="Plan timeline">
          {/* --left is the label column's width, shared by the sticky cells and the absolute grid lines. */}
          <div className="relative [--left:164px] sm:[--left:260px]" style={{ width: `calc(var(--left) + ${width}px)` } as CSSProperties}>
            <div>
              {/* header: months + weeks */}
              <div className="sticky top-0 z-20 flex border-b border-zinc-200 bg-white">
                <div className={cx(LEFT, 'sticky left-0 z-10 shrink-0 border-r border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-500')}>Sets</div>
                <div className="relative h-14 shrink-0" style={{ width }}>
                  {months.map((m, i) => {
                    // The first month may start before the range; skip its label if the next one is too close.
                    if (x(m) < 0 && months[i + 1] && x(months[i + 1]) < 48) return null
                    return (
                      <span key={m.getTime()} className="absolute top-2 whitespace-nowrap pl-2 text-sm font-medium" style={{ left: Math.max(0, x(m)) }}>
                        {format(m, 'MMM')}
                      </span>
                    )
                  })}
                  {weeks.map((w) => (
                    <span key={w.getTime()} className="absolute bottom-1.5 border-l border-zinc-200 pl-1 text-[11px] text-zinc-400" style={{ left: x(w) }}>
                      {format(w, 'd')}
                    </span>
                  ))}
                </div>
              </div>

              <div className="relative">
                {/* week grid, today and interview lines */}
                <div className="pointer-events-none absolute inset-y-0 z-0" style={{ left: 'var(--left)', width }} aria-hidden>
                  {weeks.map((w, i) => (
                    <span key={w.getTime()} className={cx('absolute inset-y-0 border-l', i % 2 ? 'border-zinc-100' : 'border-zinc-100')} style={{ left: x(w) }} />
                  ))}
                  {interview && interview > rangeStart && interview < rangeEnd && (
                    <>
                      <span className="absolute inset-y-0 bg-[repeating-linear-gradient(135deg,transparent_0_6px,rgba(0,0,0,0.035)_6px_12px)]" style={{ left: x(interview), right: 0 }} />
                      <span className="absolute inset-y-0 border-l-2 border-dashed border-red-400" style={{ left: x(interview) }} />
                    </>
                  )}
                  <span className="absolute inset-y-0 w-0.5 bg-brand" style={{ left: x(today) }} />
                </div>

                {lanes.map((lane) => {
                  const t = TRACKS.find((x) => x.id === lane.track)!
                  const c = COLORS[lane.track]
                  return (
                    <div key={lane.track} role="rowgroup">
                      <div className="relative z-10 flex border-b border-zinc-100 bg-[#f7f8fc]">
                        <div className={cx(LEFT, 'sticky left-0 shrink-0 border-r border-zinc-200 bg-[#f7f8fc] px-4 py-2.5')}>
                          <span className="flex items-center gap-2 text-sm font-semibold">
                            <span className={cx('size-2.5 rounded-full', c.strong)} />
                            {t.short}
                          </span>
                          <span className="block text-xs text-zinc-500">{lane.perWeek ? `${lane.perWeek} new a week` : 'Paused'}</span>
                        </div>
                        <div className="shrink-0" style={{ width }} />
                      </div>
                      {lane.bars.map((b) => {
                        const live = drag?.id === b.id ? drag : null
                        const { start, end } = b
                        const done = b.started >= b.total
                        const pct = b.total ? b.started / b.total : 0
                        const left = Math.min(Math.max(0, x(start)), width - DAY * 2)
                        // Bars past the end of the grid are cut off with a fade.
                        const clipped = x(end) > width
                        const w = Math.max(DAY * 2, Math.min(x(end), width) - left)
                        const late = interview && start >= interview && !done
                        return (
                          <div key={b.id} role="row" className="group/row relative flex border-b border-zinc-100" style={{ height: ROW }}>
                            <div role="rowheader" className={cx(LEFT, 'sticky left-0 z-10 flex shrink-0 flex-col justify-center border-r border-zinc-200 bg-white px-4')}>
                              <span className="truncate text-sm font-medium" title={b.description}>
                                {b.label}
                              </span>
                              <span className="flex items-center gap-1.5 truncate text-xs text-zinc-500">
                                {b.started}/{b.total}
                                {b.pinned && (
                                  <button className="text-brand hover:underline" onClick={() => saveSettings({ schedule: unpinBar(settings, b.id) })} title="Put it back where Grind would schedule it">
                                    · moved, reset
                                  </button>
                                )}
                                {late && <span className="hidden text-amber-700 sm:inline">· after interview</span>}
                                {!done && start > today && (
                                  <button className="font-medium text-brand hover:underline" onClick={() => saveSettings({ schedule: pinBar(settings, b.id, today) })}>
                                    · start now
                                  </button>
                                )}
                              </span>
                            </div>
                            <div className="relative shrink-0" style={{ width }}>
                              <div
                                role="gridcell"
                                tabIndex={done ? -1 : 0}
                                aria-label={`${b.label}: ${format(start, 'd MMM')} to ${format(addDays(end, -1), 'd MMM')}, ${b.started} of ${b.total} started.${done ? '' : ' Use the left and right arrow keys to move it by a week.'}`}
                                onPointerDown={(e) => onDown(e, b)}
                                onPointerMove={(e) => update(e.clientX)}
                                onPointerUp={() => onUp(b)}
                                onPointerCancel={() => {
                                  endDrag()
                                  setPreview(null)
                                }}
                                onLostPointerCapture={() => {
                                  if (dragRef.current) onUp(b)
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                                    e.preventDefault()
                                    nudge(b, e.key === 'ArrowRight' ? 7 : -7)
                                  }
                                }}
                                className={cx(
                                  'absolute top-2.5 flex h-8 touch-none select-none items-center overflow-hidden rounded-lg outline-none ring-offset-1 focus-visible:ring-2',
                                  c.soft,
                                  c.ring,
                                  done ? 'cursor-default' : live?.moved ? 'z-10 cursor-grabbing shadow-lg ring-2' : drag ? 'cursor-grab' : 'cursor-grab transition-[left,width,box-shadow] duration-300 ease-snappy hover:shadow-md',
                                  clipped && 'rounded-r-none [mask-image:linear-gradient(to_right,black_calc(100%-32px),transparent)]',
                                  b.paused && 'opacity-50',
                                  late && 'ring-2 ring-amber-400',
                                )}
                                style={{ left, width: w }}
                              >
                                <span className={cx('absolute inset-y-0 left-0', c.strong, done && 'opacity-60')} style={{ width: `${pct * 100}%` }} />
                                <span className={cx('relative flex min-w-0 items-center gap-1.5 px-2 text-xs font-semibold', c.text)}>
                                  {!done && <GripVertical className="size-3.5 shrink-0 opacity-50" />}
                                  {done ? <Check className="size-3.5 shrink-0" /> : null}
                                  <span className="truncate">{w > 90 ? `${b.started}/${b.total}` : ''}</span>
                                </span>
                              </div>
                              {live && live.moved && (
                                <span className="pointer-events-none absolute -top-0.5 z-20 whitespace-nowrap rounded-md bg-ink px-1.5 py-0.5 text-[11px] font-medium text-white" style={{ left }}>
                                  {start.getTime() === live.min.getTime() && live.min.getTime() === today.getTime() ? 'Today (earliest)' : format(start, 'EEE d MMM')}
                                </span>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-zinc-100 px-5 py-3 text-xs text-zinc-500">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-0.5 bg-brand" /> Today
          </span>
          {interview && (
            <span className="flex items-center gap-1.5">
              <span className="h-3 border-l-2 border-dashed border-red-400" /> Interview
            </span>
          )}
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-5 rounded bg-violet-200">
              <span className="block h-full w-2 rounded-l bg-violet-500" />
            </span>
            Darker part = started
          </span>
          <TimelineCredit className="ml-auto" />
        </div>
      </section>
    </div>
  )
}
