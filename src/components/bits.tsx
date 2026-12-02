import type { ReactNode } from 'react'
import type { CardRecord, Difficulty, Question } from '../types'
import { TRACKS } from '../types'
import { SOURCE_LABELS } from '../data'
import { MASTERED_DAYS, currentIntervalDays } from '../srs/scheduler'

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}

const DIFF_STYLE: Record<Difficulty, string> = {
  easy: 'text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950',
  medium: 'text-amber-700 bg-amber-50 dark:text-amber-300 dark:bg-amber-950',
  hard: 'text-red-700 bg-red-50 dark:text-red-300 dark:bg-red-950',
}

export function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cx('inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium', className ?? 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300')}>
      {children}
    </span>
  )
}

export function DifficultyPill({ d }: { d?: Difficulty }) {
  if (!d) return null
  return <Pill className={DIFF_STYLE[d]}>{d[0].toUpperCase() + d.slice(1)}</Pill>
}

export const trackLabel = (t: string) => TRACKS.find((x) => x.id === t)?.short ?? t

export function QuestionMeta({ q }: { q: Question }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      <Pill>{trackLabel(q.track)}</Pill>
      <DifficultyPill d={q.difficulty} />
      <Pill>{SOURCE_LABELS[q.source]}</Pill>
      {q.premium && <Pill className="bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300">Premium</Pill>}
      {q.tags.slice(0, 2).map((t) => (
        <Pill key={t}>{t}</Pill>
      ))}
    </div>
  )
}

export type Status = 'new' | 'learning' | 'mastered'

export function statusOf(card?: CardRecord): Status {
  if (!card) return 'new'
  return currentIntervalDays(card) >= MASTERED_DAYS ? 'mastered' : 'learning'
}

export function StatusPill({ card }: { card?: CardRecord }) {
  const s = statusOf(card)
  const cls =
    s === 'new'
      ? 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
      : s === 'learning'
        ? 'bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300'
        : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
  return <Pill className={cls}>{s}</Pill>
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card p-6 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{children}</div>}
    </div>
  )
}
