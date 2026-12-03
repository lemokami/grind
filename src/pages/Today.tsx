import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { format, startOfWeek } from 'date-fns'
import { ArrowUp, ArrowUpRight, Check, ChevronRight, Clock, Plus, SkipForward, Sparkles } from 'lucide-react'
import { skipToTomorrow, unskip } from '../lib/actions'
import { toast } from '../components/Toast'
import type { AppData } from '../hooks/useAppData'
import type { CardRecord, Question } from '../types'
import { TRACKS } from '../types'
import { planOf } from '../data/sets'
import { buildToday, eligibleNew, projectWeek } from '../lib/queue'
import { trackPin } from '../lib/timeline'
import { hasTimer } from '../lib/timer'
import { daysToInterview } from '../lib/goal'
import { thisWeekTargets, weeklyOf, weeklyTotal } from '../lib/weekly'
import { reviewsByDay, streak } from '../lib/stats'
import { addDays, dayKey, daysBetween, startOfDay } from '../lib/dates'
import { downloadBackup } from '../lib/backup'
import { MASTERED_DAYS, currentIntervalDays } from '../srs/scheduler'
import { ReviewPanel } from '../components/ReviewPanel'
import { SourceIcon } from '../components/SourceIcon'
import { AskedAt } from '../components/Companies'
import { Duration, Num } from '../components/Num'
import { Dots, Empty, Pill, Segmented, cx, questionSubtitle, stagger, trackLabel, trackOf, type Tone } from '../components/bits'

type Tab = 'today' | 'week' | 'next'

function fmtMinutes(min: number) {
  if (min < 60) return `${min}m`
  return `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`
}

function greeting(d: Date) {
  const h = d.getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

interface Row {
  question: Question
  card?: CardRecord
  lead: string
  status: { label: string; tone: Tone }
}

function StatCard({ title, value, unit, dots, pill }: { title: string; value: number; unit?: string; dots: ReactNode; pill: ReactNode }) {
  return (
    <div className="dashed flex min-h-[188px] flex-col p-5">
      <p className="truncate text-[15px] text-zinc-700">{title}</p>
      <p className="mt-auto flex items-baseline gap-2 pt-6">
        <Num value={value} rollUp className="text-[38px] font-semibold leading-none tracking-tight" />
        {unit && <span className="text-sm text-zinc-500">{unit}</span>}
      </p>
      <div className="mt-4">{dots}</div>
      <div className="mt-4">{pill}</div>
    </div>
  )
}

export function Today({ data }: { data: AppData }) {
  const { questions, cards, settings, reviews, cardById, questionById } = data
  const navigate = useNavigate()
  const [openId, setOpenId] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('today')
  const now = new Date()
  const today = startOfDay(now)

  const queue = useMemo(() => buildToday(questions, cards, settings), [questions, cards, settings])
  const week = useMemo(() => projectWeek(questions, cards, settings), [questions, cards, settings])
  // Re-render when a question's timer starts/stops so "In progress" badges stay current.
  const [timerTick, setTimerTick] = useState(0)
  useEffect(() => {
    const on = () => setTimerTick((n) => n + 1)
    window.addEventListener('grind:timer', on)
    return () => window.removeEventListener('grind:timer', on)
  }, [])
  const byDay = useMemo(() => reviewsByDay(reviews), [reviews])

  // ---- stats ----
  const weekStart = startOfWeek(now, { weekStartsOn: 1 })
  const lastWeekStart = addDays(weekStart, -7)
  const sumMin = (from: Date, to: Date) => Math.round(reviews.filter((r) => r.reviewedAt >= from && r.reviewedAt < to).reduce((s, r) => s + (r.durationSec ?? 0), 0) / 60)
  const minutesThisWeek = sumMin(weekStart, addDays(weekStart, 7))
  const minutesLastWeek = sumMin(lastWeekStart, weekStart)
  const change = minutesLastWeek ? Math.round(((minutesThisWeek - minutesLastWeek) / minutesLastWeek) * 100) : null
  const activeDaysThisWeek = Array.from({ length: 7 }, (_, i) => byDay.has(dayKey(addDays(weekStart, i)))).filter(Boolean).length
  const remaining = queue.due.length + queue.fresh.length
  const doneToday = queue.reviewedToday
  const startedThisWeek = cards.filter((c) => c.introducedAt >= weekStart && !c.known && !c.breezed).length
  // Counted from the day you joined, so a midweek start isn't measured against a full week.
  const fullWeekly = weeklyOf(settings, planOf(settings).tracks)
  const weekly = { ...thisWeekTargets(fullWeekly, settings, now) }
  // Tracks moved past this week on the Plan don't count toward it.
  for (const t of TRACKS) {
    const pin = trackPin(settings, t.id)
    if (pin && pin >= addDays(weekStart, 7)) weekly[t.id] = 0
  }
  const weekTarget = weeklyTotal(weekly)
  const doneThisWeekByTrack = new Map<string, number>()
  for (const c of cards) {
    if (c.known || c.breezed || c.introducedAt < weekStart) continue
    const t = questionById.get(c.questionId)?.track
    if (t) doneThisWeekByTrack.set(t, (doneThisWeekByTrack.get(t) ?? 0) + 1)
  }
  const plan = planOf(settings)
  const pool = questions.filter(plan.has).length
  const mastered = cards.filter((c) => currentIntervalDays(c) >= MASTERED_DAYS).length
  const s = streak(byDay)

  // ---- queue rows ----
  const rows: Row[] = useMemo(() => {
    if (tab === 'today') {
      return [
        ...queue.due.map(({ question, card }) => {
          const overdue = daysBetween(card.due, today)
          return { question, card, lead: trackOf(question.track).code, status: hasTimer(question.id) ? { label: 'In progress', tone: 'lime' as Tone } : overdue > 0 ? { label: `${overdue}d overdue`, tone: 'amber' as Tone } : { label: 'Review', tone: 'green' as Tone } }
        }),
        ...queue.fresh.map((question) => ({ question, lead: trackOf(question.track).code, status: hasTimer(question.id) ? { label: 'In progress', tone: 'lime' as Tone } : { label: 'New', tone: 'violet' as Tone } })),
      ]
    }
    if (tab === 'week') {
      return week.slice(1).flatMap((d) => [
        ...d.due.map(({ question, card }) => ({ question, card, lead: format(d.date, 'EEE'), status: { label: 'Review', tone: 'green' as Tone } })),
        ...d.fresh.map((question) => ({ question, lead: format(d.date, 'EEE'), status: { label: 'New', tone: 'violet' as Tone } })),
      ])
    }
    const planned = new Set(week.flatMap((d) => d.fresh.map((q) => q.id)))
    return eligibleNew(questions, cardById, settings, now, { includeUpcoming: true })
      .filter((q) => !planned.has(q.id))
      .slice(0, 8)
      .map((question) => ({ question, lead: trackOf(question.track).code, status: { label: 'Later', tone: 'neutral' as Tone } }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, queue, week, cards, questions, cardById, settings, timerTick])

  // ---- week at a glance ----
  const glance = week.slice(0, 5).map((w, i) => ({ d: w.date, count: w.due.length + w.fresh.length + (i === 0 ? doneToday : 0), done: i === 0 ? doneToday : 0 }))

  // ---- focus suggestion: patterns you struggled with in the last 30 days ----
  const weakSpots = useMemo(() => {
    const since = addDays(now, -30)
    const m = new Map<string, { track: string; tag: string; total: number; hard: number }>()
    for (const r of reviews) {
      if (r.reviewedAt < since) continue
      const q = questionById.get(r.questionId)
      if (!q) continue
      const tag = q.tags[0] ?? 'general'
      const k = `${q.track}|${tag}`
      const e = m.get(k) ?? { track: q.track, tag, total: 0, hard: 0 }
      e.total++
      if (r.rating <= 2) e.hard++
      m.set(k, e)
    }
    return [...m.values()].filter((e) => e.hard > 0).sort((a, b) => b.hard / b.total - a.hard / a.total || b.hard - a.hard).slice(0, 2)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviews, questionById])

  const firstUp = queue.due[0]?.question ?? queue.fresh[0]

  // ---- track progress ----
  const trackRows = TRACKS.filter((t) => plan.tracks.includes(t.id)).map((t) => {
    const qs = questions.filter((q) => q.track === t.id && plan.has(q))
    const started = qs.filter((q) => cardById.has(q.id)).length
    const due = queue.due.filter((x) => x.question.track === t.id).length
    return { ...t, total: qs.length, started, due, weekDone: doneThisWeekByTrack.get(t.id) ?? 0, weekTarget: weekly[t.id], perWeek: fullWeekly[t.id], parkedUntil: (() => { const p = trackPin(settings, t.id); return p && p > now && started < qs.length ? p : null })() }
  })
  const lastBackupDays = settings.lastBackupAt ? daysBetween(new Date(settings.lastBackupAt), now) : null

  const open = openId ? questionById.get(openId) : undefined
  const interviewIn = daysToInterview(settings, now)
  const skip = (q: Question) => {
    skipToTomorrow(q.id)
    toast('Moved to tomorrow', cardById.has(q.id) ? q.title : `${q.title}. The next question takes its place today.`, { label: 'Undo', onClick: () => unskip(q.id) })
  }

  return (
    <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
      {/* ---------------- main column ---------------- */}
      <div className="min-w-0 flex-1 space-y-6">
        <section className="@container enter panel p-6 sm:p-7" style={stagger(0)}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-md">
              <h1 className="text-[30px] font-semibold tracking-tight sm:text-[34px]">
                {greeting(now)}
                {settings.name.trim() ? `, ${settings.name.trim().split(' ')[0]}` : ''}
              </h1>
              <p className="mt-1 text-zinc-600">
                {interviewIn != null && interviewIn >= 0 ? `${interviewIn === 0 ? 'Interview day. Good luck!' : `Interview in ${interviewIn} ${interviewIn === 1 ? 'day' : 'days'}.`} ` : ''}
                {minutesThisWeek > 0 ? `You've logged ${fmtMinutes(minutesThisWeek)} this week. ` : ''}
                {remaining > 0 ? `${queue.due.length} ${queue.due.length === 1 ? 'review' : 'reviews'} and ${queue.fresh.length} new ${queue.fresh.length === 1 ? 'question are' : 'questions are'} ready for today.` : 'You are done for today. Nice work.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/browse" className="btn h-12 px-5 text-[15px]">
                Browse questions
              </Link>
              <Link to="/browse?add=1" className="btn btn-primary h-12 px-5 text-[15px]">
                <Plus className="size-4" /> Add question
              </Link>
            </div>
          </div>

          <div className="mt-7 grid gap-3 @sm:grid-cols-2 @xl:grid-cols-4">
            <div className="flex min-h-[188px] flex-col rounded-2xl border border-dashed border-ink bg-lime p-5">
              <p className="truncate text-[15px] font-medium">Time logged</p>
              <p className="mt-auto flex items-baseline gap-2 pt-6 text-[38px] font-semibold leading-none tracking-tight">
                <Duration minutes={minutesThisWeek} rollUp />
              </p>
              <div className="mt-4">
                <Dots filled={activeDaysThisWeek} total={7} color="bg-ink" empty="bg-ink/15" size="size-2" />
              </div>
              <div className="mt-4">
                <span className="inline-flex w-fit items-center gap-1 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1 text-xs font-medium text-white">
                  <ArrowUp className="size-3" />
                  {change == null ? `${activeDaysThisWeek}/7 days` : `${change >= 0 ? '+' : ''}${change}% vs last wk`}
                </span>
              </div>
            </div>
            <StatCard
              title="Today"
              value={remaining}
              unit={`${doneToday} done`}
              dots={<Dots filled={Math.min(doneToday, 8)} total={Math.min(8, doneToday + remaining) || 1} color="bg-brand" empty="bg-brand-soft" size="size-2" />}
              pill={
                remaining === 0 ? (
                  <Pill tone="green">
                    <Check className="size-3" /> All done today
                  </Pill>
                ) : (
                  <Pill tone="violet">
                    {queue.due.length} {queue.due.length === 1 ? 'review' : 'reviews'} · {queue.fresh.length} new
                  </Pill>
                )
              }
            />
            <StatCard
              title="Started"
              value={cards.length}
              unit={`of ${pool}`}
              dots={<Dots filled={Math.round((cards.length / Math.max(1, pool)) * 8)} total={8} color="bg-brand/40" empty="bg-zinc-200" size="size-2" />}
              pill={
                <Pill tone="violet">
                  <Plus className="size-3" /> {startedThisWeek} of {weekTarget} this week
                </Pill>
              }
            />
            <StatCard
              title="Mastered"
              value={mastered}
              unit="21d+ gap"
              dots={<Dots filled={Math.min(8, Math.round((mastered / Math.max(1, cards.length)) * 8))} total={8} size="size-2" />}
              pill={
                <Pill tone="green">
                  <ArrowUp className="size-3" /> {s}-day streak
                </Pill>
              }
            />
          </div>
        </section>

        <section className="enter panel p-6 sm:p-7" style={stagger(2)}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-[22px] font-semibold tracking-tight">Your queue</h2>
              <p className="text-sm text-zinc-500">{format(now, 'EEEE d MMMM')}</p>
            </div>
            <Segmented<Tab>
              value={tab}
              onChange={setTab}
              options={[
                ['today', 'Today'],
                ['week', 'This week'],
                ['next', 'Up next'],
              ]}
            />
          </div>

          <ul key={tab} className="mt-5 space-y-2.5">
            {rows.length === 0 && (
              <li>
                <Empty title={tab === 'today' ? 'All done for today 🎉' : tab === 'week' ? 'Nothing planned for the rest of the week' : 'No more new questions at your level'}>
                  {tab === 'today' && (
                    <>
                      Come back tomorrow, or pick something from{' '}
                      <Link className="underline" to="/browse">
                        Questions
                      </Link>
                      .
                    </>
                  )}
                </Empty>
              </li>
            )}
            {rows.map((r, i) => (
              <li key={r.question.id} className="enter group/row relative" style={stagger(Math.min(i, 8))}>
                <button onClick={() => setOpenId(r.question.id)} className="press group row flex w-full items-center gap-4 px-4 py-3.5 text-left hover:bg-[#eef0f8] sm:px-5">
                  <span className="w-12 shrink-0 text-[17px] font-semibold">{r.lead}</span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 font-medium text-pretty sm:line-clamp-1">{r.question.title}</span>
                    <span className="flex min-w-0 items-center gap-1.5">
                      <SourceIcon source={r.question.source} size={14} />
                      <span className="truncate text-sm text-zinc-500">{questionSubtitle(r.question)}</span>
                      {settings.companies.length > 0 && r.question.companies && Object.keys(r.question.companies).some((c) => settings.companies.includes(c)) && (
                        <AskedAt q={{ ...r.question, companies: Object.fromEntries(Object.entries(r.question.companies).filter(([c]) => settings.companies.includes(c))) }} targets={settings.companies} max={3} size={16} />
                      )}
                    </span>
                  </span>
                  <span className="hidden w-36 truncate text-[15px] text-zinc-700 md:block">{trackLabel(r.question.track)}</span>
                  <span className="hidden w-16 text-[15px] text-zinc-500 sm:block">{trackOf(r.question.track).minutes} min</span>
                  <span className="hidden w-24 sm:block">
                    <Pill tone={r.status.tone}>{r.status.label}</Pill>
                  </span>
                  {tab === 'today' && <span className="w-9 shrink-0" aria-hidden />}
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white transition-colors duration-200 group-hover:bg-ink group-hover:text-white">
                    <ChevronRight className="size-4 transition-transform duration-200 ease-snappy group-hover:translate-x-0.5" />
                  </span>
                </button>
                {tab === 'today' && (
                  <button
                    className="press absolute right-[68px] top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-xl text-zinc-500 opacity-0 transition-opacity duration-150 group-hover/row:opacity-100 hover:bg-white hover:text-ink focus-visible:opacity-100 sm:right-[72px] [@media(hover:none)]:opacity-100"
                    onClick={() => skip(r.question)}
                    title="Skip to tomorrow"
                    aria-label={`Skip ${r.question.title} to tomorrow`}
                  >
                    <SkipForward className="size-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>

          <div className="mt-7 flex items-center justify-between">
            <h3 className="font-semibold">Week at a glance</h3>
            <div className="flex items-center gap-4 text-sm text-zinc-500">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-ink" /> Done
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-brand-soft" /> Due
              </span>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {glance.map((g, i) => (
              <div key={i} style={stagger(i + 3)} className={cx('enter flex min-h-[140px] flex-col rounded-2xl p-4', i === 0 ? 'bg-ink text-white' : 'dashed')}>
                <div className="flex justify-between text-sm">
                  <span className="font-semibold">{format(g.d, 'EEE')}</span>
                  <span className={i === 0 ? 'text-white/60' : 'text-zinc-500'}>{format(g.d, 'd')}</span>
                </div>
                <p className={cx('mt-auto text-3xl font-semibold', i === 0 && 'text-lime')}>
                  <Num value={g.count} />
                </p>
                <p className={cx('text-sm', i === 0 ? 'text-white/60' : 'text-zinc-500')}>{g.count === 1 ? 'question' : 'questions'}</p>
                <div className="mt-2">
                  <Dots filled={Math.min(g.done, 8)} total={Math.min(Math.max(g.count, 1), 8)} color={i === 0 ? 'bg-lime' : 'bg-ink'} empty={i === 0 ? 'bg-white/25' : 'bg-brand-soft'} size="size-2" />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* ---------------- right column ---------------- */}
      <div className="w-full shrink-0 space-y-6 xl:w-[364px]">
        <section className="enter rounded-[28px] bg-brand p-6 text-white" style={stagger(1)}>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-lime px-2.5 py-1 text-xs font-semibold text-ink">
              <Sparkles className="size-3" /> Focus suggestion
            </span>
            <span className="cursor-help text-sm text-white/80 underline underline-offset-2" title="Based on your Again / Hard ratings in the last 30 days, grouped by pattern. With no history yet, it shows your next picks.">
              Why this?
            </span>
          </div>
          <h2 className="mt-4 text-[26px] font-semibold leading-tight tracking-tight">
            {weakSpots.length ? `${weakSpots.length} ${weakSpots.length === 1 ? 'pattern needs' : 'patterns need'} another pass` : 'Start with today’s picks'}
          </h2>
          <ul className="mt-5 space-y-3">
            {weakSpots.length
              ? weakSpots.map((w) => (
                  <li key={w.track + w.tag}>
                    <button onClick={() => navigate(`/browse?track=${w.track}&q=${encodeURIComponent(w.tag)}`)} className="press group flex w-full items-center gap-3 rounded-2xl border border-dashed border-white/30 p-4 text-left hover:border-white/60 hover:bg-white/5">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">
                          {trackOf(w.track).code} · {w.tag}
                        </span>
                        <span className="block text-sm text-white/70">
                          {w.hard} of {w.total} reviews were Again or Hard
                        </span>
                      </span>
                      <ArrowUpRight className="size-4 shrink-0 transition-transform duration-200 ease-snappy group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                    </button>
                  </li>
                ))
              : queue.fresh.slice(0, 2).map((q) => (
                  <li key={q.id}>
                    <button onClick={() => setOpenId(q.id)} className="press group flex w-full items-center gap-3 rounded-2xl border border-dashed border-white/30 p-4 text-left hover:border-white/60 hover:bg-white/5">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">
                          {trackOf(q.track).code} · {q.title}
                        </span>
                        <span className="block truncate text-sm text-white/70">{questionSubtitle(q)}</span>
                      </span>
                      <ArrowUpRight className="size-4 shrink-0 transition-transform duration-200 ease-snappy group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                    </button>
                  </li>
                ))}
          </ul>
          <button className="btn btn-lime mt-5 h-12 w-full text-[15px]" disabled={!firstUp} onClick={() => firstUp && setOpenId(firstUp.id)}>
            {firstUp ? 'Start next question' : 'Nothing left today'}
          </button>
        </section>

        <section className="enter panel p-6" style={stagger(3)}>
          <div className="flex items-center justify-between">
            <h2 className="text-[22px] font-semibold tracking-tight">Track progress</h2>
            <Pill tone="amber">{queue.due.length} due</Pill>
          </div>
          <ul className="mt-5 space-y-3">
            {trackRows.map((t, i) => {
              const pct = t.total ? Math.round((t.started / t.total) * 100) : 0
              const complete = t.total > 0 && t.started === t.total
              return (
                <li key={t.id}>
                  <Link to={`/browse?track=${t.id}`} className="press dashed block p-4 hover:bg-zinc-50">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold">{t.short}</p>
                        <p className="text-sm text-zinc-500">
                          {t.parkedUntil && !t.weekDone ? `Starts ${format(t.parkedUntil, 'd MMM')} (moved on Plan)` : t.weekTarget ? `${Math.min(t.weekDone, t.weekTarget)} of ${t.weekTarget} new this week` : t.perWeek ? 'Starts next week' : 'Paused'}
                          {t.due ? ` · ${t.due} due` : ''}
                        </p>
                      </div>
                      <span className={cx('text-[15px] font-semibold', complete && 'text-emerald-600')}>
                        {t.started} / {t.total}
                      </span>
                    </div>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-100" role="img" aria-label={`${pct}% started`}>
                      <div className={cx('grow-x h-full rounded-full transition-[width] duration-500 ease-snappy', complete ? 'bg-emerald-600' : 'bg-ink')} style={{ width: `${Math.max(pct, t.started ? 3 : 0)}%`, ...stagger(i) }} />
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
          <button onClick={() => downloadBackup()} className="press mt-5 flex w-full items-center gap-3 rounded-2xl bg-brand-soft p-4 text-left hover:bg-[#e2dcfc]">
            <span className="flex size-9 items-center justify-center rounded-xl bg-[#d4cbfb] text-brand">
              <Clock className="size-4" />
            </span>
            <span>
              <span className="block font-semibold">{lastBackupDays == null ? 'Not backed up yet' : `Last backup: ${lastBackupDays === 0 ? 'today' : `${lastBackupDays} ${lastBackupDays === 1 ? 'day' : 'days'} ago`}`}</span>
              <span className="block text-sm text-zinc-600">Tap to download · reminder every {settings.backupIntervalDays} days</span>
            </span>
          </button>
        </section>
      </div>

      {open && <ReviewPanel question={open} card={cardById.get(open.id)} settings={settings} onClose={() => setOpenId(null)} />}
    </div>
  )
}
