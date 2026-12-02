import type { ReactNode } from 'react'
import type { CardRecord, Difficulty, Question } from '../types'
import { TRACKS } from '../types'
import { SOURCE_LABELS, LISTS } from '../data'
import { MASTERED_DAYS, currentIntervalDays } from '../srs/scheduler'

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}

export type Tone = 'neutral' | 'green' | 'amber' | 'violet' | 'red' | 'lime' | 'dark'

const TONES: Record<Tone, string> = {
  neutral: 'bg-zinc-100 text-zinc-600',
  green: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-700',
  violet: 'bg-brand-soft text-brand',
  red: 'bg-red-50 text-red-700',
  lime: 'bg-lime text-ink',
  dark: 'bg-ink text-white',
}

export function Pill({ children, tone = 'neutral', className }: { children: ReactNode; tone?: Tone; className?: string }) {
  return <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium', TONES[tone], className)}>{children}</span>
}

const DIFF_TONE: Record<Difficulty, Tone> = { easy: 'green', medium: 'amber', hard: 'red' }

export function DifficultyPill({ d }: { d?: Difficulty }) {
  if (!d) return null
  return <Pill tone={DIFF_TONE[d]}>{d[0].toUpperCase() + d.slice(1)}</Pill>
}

export const trackOf = (t: string) => TRACKS.find((x) => x.id === t)!
export const trackLabel = (t: string) => trackOf(t)?.short ?? t

/** One-line secondary text for a question, like "LeetCode · Blind 75 · graphs". */
export function questionSubtitle(q: Question) {
  const list = q.lists.map((l) => LISTS[l]).filter(Boolean)[0]
  return [SOURCE_LABELS[q.source], list, q.tags[0]].filter(Boolean).join(' · ')
}

export type Status = 'new' | 'learning' | 'mastered'

export function statusOf(card?: CardRecord): Status {
  if (!card) return 'new'
  return currentIntervalDays(card) >= MASTERED_DAYS ? 'mastered' : 'learning'
}

export function StatusPill({ card }: { card?: CardRecord }) {
  const s = statusOf(card)
  return <Pill tone={s === 'new' ? 'violet' : s === 'learning' ? 'amber' : 'green'}>{s[0].toUpperCase() + s.slice(1)}</Pill>
}

/** Row of small dots, e.g. 5 of 8 filled. */
export function Dots({ filled, total, color = 'bg-ink', empty = 'bg-zinc-200', size = 'size-2.5' }: { filled: number; total: number; color?: string; empty?: string; size?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-1" aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cx('rounded-full', size, i < filled ? color : empty)} />
      ))}
    </div>
  )
}

export function TrackBadge({ track, className }: { track: string; className?: string }) {
  return (
    <span className={cx('inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-[11px] font-semibold', className)}>
      {trackOf(track)?.code ?? '?'}
    </span>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="row p-8 text-center">
      <p className="font-semibold">{title}</p>
      {children && <div className="mt-1 text-sm text-zinc-500">{children}</div>}
    </div>
  )
}

export function PageHeader({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[28px] font-semibold tracking-tight sm:text-[34px]">{title}</h1>
        {sub && <p className="mt-1 text-zinc-500">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-3">{children}</div>}
    </div>
  )
}

export function QuestionMeta({ q }: { q: Question }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Pill>{trackOf(q.track)?.code}</Pill>
      <DifficultyPill d={q.difficulty} />
      <Pill>{SOURCE_LABELS[q.source]}</Pill>
      {q.premium && <Pill tone="violet">Premium</Pill>}
      {q.tags.slice(0, 2).map((t) => (
        <Pill key={t}>{t}</Pill>
      ))}
    </div>
  )
}
