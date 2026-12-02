import { useEffect, useRef, useState } from 'react'
import type { CardRecord, Question, Settings } from '../types'
import { RATING_LABELS } from '../types'
import { previewIntervals, type Grade } from '../srs/scheduler'
import { rateQuestion, saveNotes } from '../lib/actions'
import { formatInterval } from '../lib/dates'
import { QuestionMeta, cx } from './bits'

const HOW_TO: Record<string, string> = {
  dsa: 'Re-solve it fully from scratch (no peeking at your old code). Rate honestly: Again if you could not get a working solution.',
  frontend: 'Build it end-to-end in the GreatFrontEnd editor. Rate on how cleanly you got to a working, accessible solution.',
  javascript: 'Implement it from scratch and run the tests. Rate on how cleanly you got every case passing.',
  sql: 'Write the query from scratch and run it against the examples.',
  'system-design': 'Spend 30–45 min sketching the design yourself first (requirements → API → data → high-level → deep dives). Then read the breakdown and rate how close you were.',
  lld: 'Spend 30–45 min sketching classes, interfaces and key flows yourself first. Then compare with the reference and rate how close you were.',
}

const RATING_STYLE: Record<Grade, string> = {
  1: 'border-red-300 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950',
  2: 'border-amber-300 hover:bg-amber-50 dark:border-amber-900 dark:hover:bg-amber-950',
  3: 'border-emerald-300 hover:bg-emerald-50 dark:border-emerald-900 dark:hover:bg-emerald-950',
  4: 'border-sky-300 hover:bg-sky-50 dark:border-sky-900 dark:hover:bg-sky-950',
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
  const dialogRef = useRef<HTMLDivElement>(null)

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
    if (card && notes !== card.notes) await saveNotes(question.id, notes)
    const saved = await rateQuestion({
      questionId: question.id,
      grade: g,
      durationSec: startedAt ? elapsed : undefined,
      usedSolution,
      note: note.trim(),
    })
    if (notes && !card) await saveNotes(saved.questionId, notes)
    onClose(true)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) {
        if (e.key === 'Escape') (e.target as HTMLElement).blur()
        return
      }
      if (e.key === 'Escape') onClose(false)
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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={() => onClose(false)}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-title"
        className="card max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-b-none p-5 shadow-xl outline-none sm:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="review-title" className="text-lg font-semibold leading-snug">
              {question.title}
            </h2>
            <div className="mt-1.5">
              <QuestionMeta q={question} />
            </div>
          </div>
          <button className="btn px-2" onClick={() => onClose(false)} aria-label="Close">
            ✕
          </button>
        </div>

        {question.prompt && <p className="mt-4 rounded-lg bg-zinc-50 p-3 text-sm dark:bg-zinc-800/60">{question.prompt}</p>}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {question.url ? (
            <button className="btn btn-primary" onClick={openQuestion}>
              Open question ↗ <kbd className="ml-1 rounded bg-white/20 px-1 text-[10px]">O</kbd>
            </button>
          ) : (
            <button className="btn btn-primary" onClick={() => setStartedAt(Date.now())} disabled={startedAt != null}>
              Start timer
            </button>
          )}
          <span className="font-mono text-sm tabular-nums text-zinc-500" aria-label="Elapsed time">
            ⏱ {startedAt ? fmtTime(elapsed) : '0:00'}
          </span>
          {card && (
            <span className="text-xs text-zinc-500">
              Reviewed {card.reviews}× · last {card.lastReviewedAt.toLocaleDateString()}
            </span>
          )}
        </div>

        <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">{HOW_TO[question.track]}</p>

        <label className="mt-4 block">
          <span className="label">Notes (kept with this question)</span>
          <textarea
            className="input mt-1 h-20 w-full resize-y"
            placeholder="Key insight, pattern, gotchas… e.g. 'monotonic stack, store indices'"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={() => card && notes !== card.notes && saveNotes(question.id, notes)}
          />
        </label>

        <label className="mt-3 block">
          <span className="label">Note for this attempt (optional)</span>
          <input className="input mt-1 w-full" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. forgot the edge case for empty input" />
        </label>

        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={usedSolution} onChange={(e) => setUsedSolution(e.target.checked)} className="size-4 accent-emerald-600" />
          I looked at the solution / hints <span className="text-zinc-500">(caps the rating at Hard)</span>
        </label>

        <div className="mt-5">
          <span className="label">How hard was it?</span>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {([1, 2, 3, 4] as Grade[]).map((g) => {
              const disabled = saving || (usedSolution && g > 2)
              return (
                <button
                  key={g}
                  disabled={disabled}
                  onClick={() => rate(g)}
                  className={cx('rounded-lg border bg-white px-2 py-2 text-left transition disabled:opacity-40 dark:bg-zinc-900', RATING_STYLE[g])}
                >
                  <div className="flex items-baseline justify-between">
                    <span className="font-semibold">{RATING_LABELS[g]}</span>
                    <kbd className="text-[10px] text-zinc-400">{g}</kbd>
                  </div>
                  <div className="text-[11px] text-zinc-500">{RATING_HELP[g]}</div>
                  <div className="mt-1 text-xs font-medium tabular-nums">{preview ? `next: ${formatInterval(preview[g])}` : '…'}</div>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
