import { useEffect, useRef, useState } from 'react'
import type { CardRecord, Question, Settings } from '../types'
import { RATING_LABELS } from '../types'
import { previewIntervals, type Grade } from '../srs/scheduler'
import { rateQuestion, saveNotes } from '../lib/actions'
import { daysBetween, formatInterval, startOfDay } from '../lib/dates'
import { toast } from './Toast'
import { ExternalLink, Timer, X } from 'lucide-react'
import { QuestionMeta, TrackBadge, cx } from './bits'

const HOW_TO: Record<string, string> = {
  dsa: 'Re-solve it fully from scratch (no peeking at your old code). Rate honestly: Again if you could not get a working solution.',
  frontend: 'Build it end-to-end in the GreatFrontEnd editor. Rate on how cleanly you got to a working, accessible solution.',
  javascript: 'Implement it from scratch and run the tests. Rate on how cleanly you got every case passing.',
  sql: 'Write the query from scratch and run it against the examples.',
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

function fmtTime(s: number) {
  const m = Math.floor(s / 60)
  return `${m}:${String(s % 60).padStart(2, '0')}`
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
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [elapsed, setElapsed] = useState(0)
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

  useEffect(() => {
    if (startedAt == null) return
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000)
    return () => clearInterval(t)
  }, [startedAt])

  const openQuestion = () => {
    if (question.url) window.open(question.url, '_blank', 'noopener,noreferrer')
    if (startedAt == null) setStartedAt(Date.now())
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
      durationSec: startedAt ? elapsed : undefined,
      usedSolution,
      note: note.trim(),
    })
    if (notes && !card) await saveNotes(saved.questionId, notes)
    const days = daysBetween(startOfDay(new Date()), saved.due)
    const shown = (usedSolution ? Math.min(g, 2) : g) as Grade
    toast(`${RATING_LABELS[shown]} · ${question.title}`, `Next review ${days <= 1 ? 'tomorrow' : `in ${formatInterval(days)}`}`)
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
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    dialogRef.current?.focus()
  }, [])

  return (
    <div className="overlay fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" data-closing={closing || undefined} onClick={() => close(false)}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-title"
        data-closing={closing || undefined}
        className="dialog panel max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-b-none p-6 shadow-2xl outline-none sm:rounded-[28px] sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 gap-3">
            <TrackBadge track={question.track} className="size-11 text-xs" />
            <div className="min-w-0">
              <h2 id="review-title" className="text-[22px] font-semibold leading-tight tracking-tight">
                {question.title}
              </h2>
              <div className="mt-2">
                <QuestionMeta q={question} />
              </div>
            </div>
          </div>
          <button className="press flex size-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200 hover:bg-zinc-50" onClick={() => close(false)} aria-label="Close">
            <X className="size-4" />
          </button>
        </div>

        {question.prompt && <p className="row mt-5 p-4 text-[15px]">{question.prompt}</p>}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          {question.url ? (
            <button className="btn btn-primary h-12 px-5 text-[15px]" onClick={openQuestion}>
              Open question <ExternalLink className="size-4" />
              <kbd className="rounded-md bg-white/15 px-1.5 text-[11px]">O</kbd>
            </button>
          ) : (
            <button className="btn btn-primary h-12 px-5 text-[15px]" onClick={() => setStartedAt(Date.now())} disabled={startedAt != null}>
              Start timer
            </button>
          )}
          <span className="flex h-12 items-center gap-2 rounded-xl bg-lime px-4 font-semibold tabular-nums" aria-label="Elapsed time">
            <Timer className="size-4" /> {startedAt ? fmtTime(elapsed) : '0:00'}
          </span>
          {card && (
            <span className="text-sm text-zinc-500">
              Reviewed {card.reviews}× · last {card.lastReviewedAt.toLocaleDateString()}
            </span>
          )}
        </div>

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
  )
}
