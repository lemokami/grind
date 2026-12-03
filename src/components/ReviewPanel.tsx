import { useEffect, useRef, useState } from 'react'
import type { CardRecord, Question, Settings } from '../types'
import { RATING_LABELS } from '../types'
import { previewIntervals, type Grade } from '../srs/scheduler'
import { rateQuestion, saveNotes, seedCalibration, skipToTomorrow, unskip } from '../lib/actions'
import { daysBetween, formatInterval, startOfDay } from '../lib/dates'
import { toast } from './Toast'
import { createPortal } from 'react-dom'
import { ExternalLink, Pause, Play, RotateCcw, SkipForward, Timer as TimerIcon, X } from 'lucide-react'
import { clearTimer, formatClock, useQuestionTimer } from '../lib/timer'
import { QuestionMeta, TrackBadge, cx, trackOf } from './bits'
import { AskedAt } from './Companies'
import { SourceIcon } from './SourceIcon'
import { SOURCE_LABELS } from '../data'
import { SET_BY_ID } from '../data/sets'
import { topicBlurb, topicLabel, topicOf } from '../lib/topics'

const HOW_TO: Record<string, string> = {
  dsa: 'Re-solve it fully from scratch (no peeking at your old code). Rate honestly: Again if you could not get a working solution.',
  frontend: 'Build it end-to-end in the GreatFrontEnd editor. Rate on how cleanly you got to a working, accessible solution.',
  javascript: 'Implement it from scratch and run the tests. Rate on how cleanly you got every case passing.',
  sql: 'Write the query from scratch and run it against the examples.',
  ai: 'Work in a real editor with your AI assistant (Cursor, Claude Code, Copilot…). Plan before prompting, keep it on track, and verify with tests. Rate both the result and how well you drove the AI.',
  backend: 'Explain it out loud or on paper first (how it works, how it scales, how it fails, when not to use it), or solve the problem from scratch. Then check the source and rate how close you were.',
  'system-design': 'Spend 30–45 min sketching the design yourself first (requirements → API → data → high-level → deep dives). Then read the breakdown and rate how close you were.',
  lld: 'Spend 30–45 min sketching classes, interfaces and key flows yourself first. Then compare with the reference and rate how close you were.',
}

const RATING_STYLE: Record<Grade, string> = {
  1: 'border-red-200 bg-red-50/60 text-red-900 hover:bg-red-50',
  2: 'border-amber-200 bg-amber-50/60 text-amber-900 hover:bg-amber-50',
  3: 'border-zinc-200 bg-lime text-ink hover:bg-lime-strong',
  4: 'border-brand bg-brand text-white hover:bg-[#2f0bb5]',
}

const RATING_HELP: Record<Grade, string> = {
  1: "Couldn't solve it",
  2: 'Solved, but struggled',
  3: 'Solved with normal effort',
  4: 'Trivial, instant',
}

export function ReviewPanel({
  question,
  card,
  settings,
  onClose,
}: {
  question: Question
  card?: CardRecord
  settings: Settings
  onClose: (rated: boolean) => void
}) {
  const [preview, setPreview] = useState<Record<Grade, number> | null>(null)
  const timer = useQuestionTimer(question.id)
  const targetMin = trackOf(question.track).minutes
  const [usedSolution, setUsedSolution] = useState(false)
  const [notes, setNotes] = useState(card?.notes ?? '')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [closing, setClosing] = useState(false)
  const [picked, setPicked] = useState<Grade | null>(null)
  const dialogRef = useRef<HTMLDivElement>(null)

  // Play the exit animation (shorter than the entrance), then unmount.
  const close = (rated: boolean) => {
    if (closing) return
    setClosing(true)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setTimeout(() => onClose(rated), reduce ? 0 : window.innerWidth < 640 ? 240 : 150)
  }

  useEffect(() => {
    previewIntervals(card?.fsrs, settings).then(setPreview)
  }, [card, settings])

  const openQuestion = () => {
    if (question.url) window.open(question.url, '_blank', 'noopener,noreferrer')
    timer.start()
  }

  // Mark a new question as already familiar: schedules it without counting as today's work.
  const markKnown = async (g: 2 | 4) => {
    if (saving) return
    setSaving(true)
    await seedCalibration([{ questionId: question.id, grade: g }])
    if (notes) await saveNotes(question.id, notes)
    clearTimer(question.id)
    toast(g === 4 ? `Known · ${question.title}` : `Rusty · ${question.title}`, g === 4 ? 'A quick refresher in about two months. Another question takes its place today.' : 'Back tomorrow for a proper go. It doesn’t use up today’s new questions.')
    close(true)
  }

  const rate = async (g: Grade) => {
    if (saving) return
    if (usedSolution && g > 2) return
    setSaving(true)
    setPicked(g)
    if (card && notes !== card.notes) await saveNotes(question.id, notes)
    const saved = await rateQuestion({
      questionId: question.id,
      grade: g,
      durationSec: timer.elapsedSec > 0 ? timer.elapsedSec : undefined,
      usedSolution,
      note: note.trim(),
    })
    if (notes && !card) await saveNotes(saved.questionId, notes)
    clearTimer(question.id)
    const days = daysBetween(startOfDay(new Date()), saved.due)
    const shown = (usedSolution ? Math.min(g, 2) : g) as Grade
    const next = `Next review ${days <= 1 ? 'tomorrow' : `in ${formatInterval(days)}`}`
    toast(`${RATING_LABELS[shown]} · ${question.title}`, saved.breezed && !card ? `Too easy to count, so another question is loaded for today. ${next}.` : next)
    close(true)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) {
        if (e.key === 'Escape') (e.target as HTMLElement).blur()
        return
      }
      if (e.key === 'Escape') close(false)
      if (['1', '2', '3', '4'].includes(e.key)) rate(Number(e.key) as Grade)
      if (e.key === 'o' && question.url) openQuestion()
      if (e.key === 't') timer.toggle()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    dialogRef.current?.focus()
  }, [])

  const over = timer.elapsedSec > targetMin * 60
  const pct = Math.min(100, (timer.elapsedSec / (targetMin * 60)) * 100)

  // Portal to <body>: animated ancestors (page transitions) would otherwise trap position: fixed.
  return createPortal(
    <div className="overlay fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" data-closing={closing || undefined} onClick={() => close(false)}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-title"
        data-closing={closing || undefined}
        className="dialog panel max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-b-none shadow-2xl outline-none sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned header: title, timer and close stay visible while scrolling to the ratings. */}
        <div className="sticky top-0 z-10 border-b border-zinc-100 bg-white/95 px-6 pt-6 pb-4 backdrop-blur-md sm:px-7">
          <div className="flex items-start gap-3">
            <TrackBadge track={question.track} className="size-11 text-xs" />
            <div className="min-w-0 flex-1">
              <h2 id="review-title" className="text-[20px] font-semibold leading-tight tracking-tight text-pretty sm:text-[22px]">
                {question.title}
              </h2>
              <div className="mt-2">
                <QuestionMeta q={question} />
                {question.companies && (
                  <div className="mt-2 flex items-center gap-2 text-xs text-zinc-500">
                    <AskedAt q={question} targets={settings.companies} max={6} size={18} />
                    <span>Asked at {Object.keys(question.companies).length} {Object.keys(question.companies).length === 1 ? 'company' : 'companies'}</span>
                  </div>
                )}
              </div>
            </div>
            <button className="press flex size-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200 hover:bg-zinc-50" onClick={() => close(false)} aria-label="Close">
              <X className="size-4" />
            </button>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <div className={cx('flex items-center gap-2 rounded-xl p-1 pl-3 transition-colors duration-300', over ? 'bg-amber-100' : 'bg-lime')}>
              <TimerIcon className="size-4 shrink-0" />
              <span className="min-w-[4.5ch] text-[17px] font-semibold tabular-nums" aria-live="off" aria-label={`Elapsed ${formatClock(timer.elapsedSec)}`}>
                {formatClock(timer.elapsedSec)}
              </span>
              <span className="hidden text-xs text-ink/60 sm:inline">/ {targetMin}m</span>
              <button className="press flex size-8 items-center justify-center rounded-lg bg-ink text-white" onClick={timer.toggle} aria-label={timer.running ? 'Pause timer' : 'Start timer'} title={`${timer.running ? 'Pause' : 'Start'} (T)`}>
                {timer.running ? <Pause className="size-3.5" fill="currentColor" /> : <Play className="size-3.5" fill="currentColor" />}
              </button>
              {timer.elapsedSec > 0 && (
                <button className="press flex size-8 items-center justify-center rounded-lg text-ink/70 hover:bg-ink/10" onClick={timer.reset} aria-label="Reset timer" title="Reset timer">
                  <RotateCcw className="size-3.5" />
                </button>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100" role="progressbar" aria-label="Time against target" aria-valuemin={0} aria-valuemax={targetMin * 60} aria-valuenow={timer.elapsedSec}>
                <div className={cx('h-full rounded-full transition-[width] duration-700 ease-linear', over ? 'bg-amber-500' : 'bg-ink')} style={{ width: `${pct}%` }} />
              </div>
              <p className="mt-1 truncate text-xs text-zinc-500">
                {timer.running ? (over ? `Over the ${targetMin} min target` : `Target ${targetMin} min`) : timer.elapsedSec ? 'Paused · keeps your time if you close this' : 'Starts when you open the question'}
              </p>
            </div>
          </div>
        </div>

        <div className="px-6 pb-6 pt-5 sm:px-7 sm:pb-7">
        {question.prompt && <p className="row mb-5 p-4 text-[15px]">{question.prompt}</p>}
        <AboutQuestion q={question} minutes={targetMin} />

        <div className="flex flex-wrap items-center gap-3">
          {question.url && (
            <button className="btn btn-primary h-12 px-5 text-[15px]" onClick={openQuestion}>
              <span className="flex size-6 items-center justify-center rounded-md bg-white">
                <SourceIcon source={question.source} size={15} />
              </span>
              Open on {SOURCE_LABELS[question.source]} <ExternalLink className="size-4" />
              <kbd className="rounded-md bg-white/15 px-1.5 text-[11px]">O</kbd>
            </button>
          )}
          {card && (
            <span className="text-sm text-zinc-500">
              Reviewed {card.reviews}× · last {card.lastReviewedAt.toLocaleDateString()}
            </span>
          )}
          <button
            className="btn ml-auto h-12 border-transparent px-3 text-zinc-600 hover:text-ink"
            disabled={saving}
            onClick={() => {
              skipToTomorrow(question.id)
              toast('Moved to tomorrow', card ? question.title : `${question.title}. The next question takes its place today.`, { label: 'Undo', onClick: () => unskip(question.id) })
              close(false)
            }}
            title="Not today. It comes back first thing tomorrow."
          >
            <SkipForward className="size-4" /> Skip to tomorrow
          </button>
        </div>

        {!card && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-[#f5f6fb] p-3 pl-4">
            <span className="mr-auto text-sm text-zinc-600">Already know this one? Skip it without solving.</span>
            <button className="btn btn-sm" disabled={saving} onClick={() => markKnown(4)} title="Comes back in about two months">
              Know it well
            </button>
            <button className="btn btn-sm" disabled={saving} onClick={() => markKnown(2)} title="Comes back tomorrow">
              Seen it, rusty
            </button>
          </div>
        )}

        <p className="mt-5 rounded-2xl border border-dashed border-zinc-300 p-4 text-[15px] text-zinc-700">{HOW_TO[question.track]}</p>

        <label className="mt-5 block">
          <span className="label">Notes (kept with this question)</span>
          <textarea
            className="field mt-1.5 h-24 w-full resize-y"
            placeholder="Key insight, pattern, gotchas… e.g. 'monotonic stack, store indices'"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={() => card && notes !== card.notes && saveNotes(question.id, notes)}
          />
        </label>

        <label className="mt-4 block">
          <span className="label">Note for this attempt (optional)</span>
          <input className="input mt-1.5 w-full" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. forgot the edge case for empty input" />
        </label>

        <label className="mt-4 flex items-center gap-2.5 text-[15px]">
          <input type="checkbox" checked={usedSolution} onChange={(e) => setUsedSolution(e.target.checked)} className="size-4 accent-brand" />
          I looked at the solution / hints <span className="text-zinc-500">(caps the rating at Hard)</span>
        </label>

        <div className="mt-6">
          <span className="label">How hard was it?</span>
          <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {([1, 2, 3, 4] as Grade[]).map((g) => {
              const disabled = (saving && picked !== g) || (usedSolution && g > 2)
              return (
                <button key={g} disabled={disabled} onClick={() => rate(g)} className={cx('press flex flex-col rounded-2xl border p-3 text-left disabled:opacity-35', RATING_STYLE[g], picked === g && 'scale-[0.97] ring-4 ring-brand/20')}>
                  <div className="flex items-baseline justify-between">
                    <span className="text-[15px] font-semibold">{RATING_LABELS[g]}</span>
                    <kbd className="text-[11px] opacity-60">{g}</kbd>
                  </div>
                  <div className="mt-0.5 text-xs opacity-70">{RATING_HELP[g]}</div>
                  <div className="mt-auto pt-2 text-sm font-semibold tabular-nums">{preview ? `next in ${formatInterval(preview[g])}` : '…'}</div>
                </button>
              )
            })}
          </div>
        </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/**
 * What the question is about, from what we know of it (topic, set, effort). The full problem
 * statement lives on the source site: we link to it rather than copy it.
 */
function AboutQuestion({ q, minutes }: { q: Question; minutes: number }) {
  const topic = topicOf(q)
  const set = q.set ? SET_BY_ID.get(q.set) : undefined
  const blurb = topicBlurb(topic)
  const label = topic === 'custom' ? null : topicLabel(q.track, topic)
  const showTopic = label && !topic.startsWith('set:')
  if (!showTopic && !set) return null
  return (
    <div className="mb-5 rounded-2xl bg-[#f5f6fb] p-4 text-sm">
      <p className="text-zinc-600">
        {showTopic && (
          <>
            <span className="font-semibold text-ink">{label}</span>
            {set ? ' · ' : ''}
          </>
        )}
        {set && <span>{set.label}</span>}
        <span> · about {minutes} min</span>
      </p>
      {(blurb || set?.description) && <p className="mt-1 text-zinc-700">{blurb ?? set!.description}</p>}
      {q.url && <p className="mt-1.5 text-xs text-zinc-500">The full problem, examples and tests are on {SOURCE_LABELS[q.source]}.</p>}
    </div>
  )
}
