import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { Link } from 'react-router'
import { format, startOfMonth, addMonths } from 'date-fns'
import { Check, GripVertical, RotateCcw } from 'lucide-react'
import type { AppData } from '../hooks/useAppData'
import { TRACKS, type Settings, type Track } from '../types'
import { saveSettings } from '../db/db'
import { buildPlan, pinTrack, pinnedCount as countPinned, unpinTrack, type PlanLane } from '../lib/timeline'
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
  id: Track
  /** Pointer x and scroll position when the drag started. */
  x0: number
  scroll0: number
  /** Last pointer x, for auto-scroll. */
  x: number
  start0: Date
  /** Earliest day it can move to: today. */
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

  // Visible range. The start only depends on what you've already started (never on moves), so
  // dragging can't shift the whole timeline under the pointer. Capped at two years ahead.
  const firstStarted = lanes.filter((l) => l.started > 0).reduce((m, l) => (l.start < m ? l.start : m), today)
  const rangeStart = weekStartOf(addDays(firstStarted < addDays(today, -28) ? addDays(today, -28) : firstStarted, -7))
  const latest = lanes.reduce((m, l) => (l.end > m ? l.end : m), interview ? addDays(interview, 7) : addDays(today, 84))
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

  const pinnedCount = countPinned(settings)
  // Sets that only start after the interview.
  const lateSets = interview ? lanes.flatMap((l) => l.segments.filter((s) => s.started < s.total && s.start >= interview)) : []

  // ---- dragging: move a track to change the day it starts ----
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
    if (moved) setPreview(pinTrack(settings, d.id, start))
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

  const onDown = (e: ReactPointerEvent, b: PlanLane) => {
    if (b.started >= b.total || e.button !== 0) return
    e.preventDefault()
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Pointer already gone (e.g. synthetic events); dragging still works while it's over the bar.
    }
    const d: Drag = { id: b.track, x0: e.clientX, x: e.clientX, scroll0: scroller.current!.scrollLeft, start0: b.opens, min: today, shift: 0, moved: false }
    dragRef.current = d
    setDrag(d)
    raf.current = requestAnimationFrame(autoScroll)
  }
  const onUp = async (b: PlanLane, label: string) => {
    const d = dragRef.current
    endDrag()
    if (!d || !d.moved || !d.shift) {
      setPreview(null)
      return
    }
    const prev = settings.schedule ?? {}
    const start = addDays(d.start0, d.shift)
    await saveSettings({ schedule: pinTrack(settings, b.track, start) })
    toast(`${label} now starts ${format(start, 'EEE d MMM')}`, start > today ? 'No new questions from it until then. Reviews carry on.' : 'It’s open now.', {
      label: 'Undo',
      onClick: () => saveSettings({ schedule: prev }),
    })
  }
  const nudge = async (b: PlanLane, days: number) => {
    if (b.started >= b.total) return
    const start = addDays(b.opens, days)
    await saveSettings({ schedule: pinTrack(settings, b.track, start < today ? today : start) })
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
          Each bar is a track, with its question sets inside in the order you'll work through them. Drag a track to choose when it starts; its length follows your weekly pace. A track you park later gives no new questions until then.
        </p>
        {lateSets.length > 0 && (
          <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {lateSets.length === 1 ? `${lateSets[0].label} starts` : `${lateSets.length} sets start`} after your interview. The core sets come first, so that's fine; add time a day or raise a track's pace if you need them.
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
                <div className={cx(LEFT, 'sticky left-0 z-10 shrink-0 border-r border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-500')}>Tracks</div>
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

                {lanes.map((b) => {
                  const t = TRACKS.find((x) => x.id === b.track)!
                  const c = COLORS[b.track]
                  const live = drag?.id === b.track ? drag : null
                  const done = b.started >= b.total
                  const left = Math.min(Math.max(0, x(b.start)), width - DAY * 2)
                  // Bars past the end of the grid are cut off with a fade.
                  const clipped = x(b.end) > width
                  const w = Math.max(DAY * 2, Math.min(x(b.end), width) - left)
                  const late = interview && b.opens >= interview && !done
                  return (
                    <div key={b.track} role="row" className="relative flex border-b border-zinc-100" style={{ height: ROW + 12 }}>
                      <div role="rowheader" className={cx(LEFT, 'sticky left-0 z-10 flex shrink-0 flex-col justify-center border-r border-zinc-200 bg-white px-4')}>
                        <span className="flex items-center gap-2 text-sm font-semibold">
                          <span className={cx('size-2.5 shrink-0 rounded-full', c.strong)} />
                          <span className="truncate">{t.short}</span>
                        </span>
                        <span className="flex flex-wrap items-center gap-x-1.5 text-xs text-zinc-500">
                          <span className="tabular-nums">
                            {b.started}/{b.total}
                          </span>
                          <span>· {b.perWeek ? `${b.perWeek}/wk` : 'Paused'}</span>
                          {b.pinned && (
                            <button className="text-brand hover:underline" onClick={() => saveSettings({ schedule: unpinTrack(settings, b.track) })} title="Put it back to start today">
                              {b.opens > today ? <span className="font-medium">· start now</span> : '· reset'}
                            </button>
                          )}
                          {late && <span className="hidden text-amber-700 sm:inline">· after interview</span>}
                        </span>
                      </div>
                      <div className="relative shrink-0" style={{ width }}>
                        <div
                          role="gridcell"
                          tabIndex={done ? -1 : 0}
                          aria-label={`${t.label}: ${format(b.opens, 'd MMM')} to ${format(addDays(b.end, -1), 'd MMM')}, ${b.started} of ${b.total} started.${done ? '' : ' Use the left and right arrow keys to move it by a week.'}`}
                          onPointerDown={(e) => onDown(e, b)}
                          onPointerMove={(e) => update(e.clientX)}
                          onPointerUp={() => onUp(b, t.short)}
                          onPointerCancel={() => {
                            endDrag()
                            setPreview(null)
                          }}
                          onLostPointerCapture={() => {
                            if (dragRef.current) onUp(b, t.short)
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                              e.preventDefault()
                              nudge(b, e.key === 'ArrowRight' ? 7 : -7)
                            }
                          }}
                          className={cx(
                            'absolute top-3 flex touch-none select-none overflow-hidden rounded-xl outline-none ring-offset-1 focus-visible:ring-2',
                            c.ring,
                            done ? 'cursor-default' : live?.moved ? 'z-10 cursor-grabbing shadow-lg ring-2' : drag ? 'cursor-grab' : 'cursor-grab transition-[left,width,box-shadow] duration-300 ease-snappy hover:shadow-md',
                            clipped && 'rounded-r-none [mask-image:linear-gradient(to_right,black_calc(100%-32px),transparent)]',
                            b.paused && 'opacity-50',
                            late && 'ring-2 ring-amber-400',
                          )}
                          style={{ left, width: w, height: ROW - 12 }}
                        >
                          {b.segments.map((s, i) => {
                            const sl = Math.max(0, x(s.start) - left)
                            const sw = Math.max(DAY, x(s.end) - x(s.start))
                            const segDone = s.started >= s.total
                            return (
                              <span
                                key={s.id}
                                title={`${s.label}: ${s.started}/${s.total} started. ${s.description}`}
                                className={cx('absolute inset-y-0 overflow-hidden', c.soft, i > 0 && 'border-l-2 border-white/80')}
                                style={{ left: sl, width: sw }}
                              >
                                <span className={cx('absolute inset-y-0 left-0', c.strong, segDone && 'opacity-60')} style={{ width: `${s.total ? (s.started / s.total) * 100 : 0}%` }} />
                                <span className={cx('relative flex h-full min-w-0 flex-col justify-center px-2 leading-tight', c.text)}>
                                  {sw > 56 && (
                                    <span className="flex min-w-0 items-center gap-1 truncate text-xs font-semibold">
                                      {segDone && <Check className="size-3 shrink-0" />}
                                      <span className="truncate">{s.label}</span>
                                    </span>
                                  )}
                                  {sw > 56 && <span className="truncate text-[11px] tabular-nums opacity-70">{s.started}/{s.total}</span>}
                                </span>
                              </span>
                            )
                          })}
                          {!done && <GripVertical className={cx('pointer-events-none absolute right-1 top-1/2 size-3.5 -translate-y-1/2 opacity-40', c.text)} />}
                        </div>
                        {live && live.moved && (
                          <span className="pointer-events-none absolute -top-0.5 z-20 whitespace-nowrap rounded-md bg-ink px-1.5 py-0.5 text-[11px] font-medium text-white" style={{ left: Math.max(0, x(b.opens)) }}>
                            {b.opens.getTime() === today.getTime() ? 'Today (earliest)' : format(b.opens, 'EEE d MMM')}
                          </span>
                        )}
                      </div>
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
            Darker part = started · lines split the sets
          </span>
          <TimelineCredit className="ml-auto" />
        </div>
      </section>
    </div>
  )
}
