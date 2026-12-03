import { Check } from 'lucide-react'
import type { Level, Question } from '../types'
import { TRACKS } from '../types'
import { SETS } from '../data/sets'
import { cx, stagger } from './bits'

/**
 * Pick question sets, grouped by track. Sets recommended for the chosen level are marked,
 * but anything can be switched on or off.
 */
export function SetPicker({
  questions,
  level,
  value,
  onChange,
  hidePremium,
}: {
  questions: Question[]
  level: Level
  value: string[]
  onChange: (next: string[]) => void
  hidePremium: boolean
}) {
  const selected = new Set(value)
  const countOf = (setId: string) => questions.filter((q) => q.set === setId && !(hidePremium && q.premium)).length
  const toggle = (id: string) => {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    onChange(SETS.map((s) => s.id).filter((s) => next.has(s)))
  }
  const setTrack = (track: string, on: boolean) => {
    const next = new Set(selected)
    for (const s of SETS) if (s.track === track && !s.auto) on ? next.add(s.id) : next.delete(s.id)
    onChange(SETS.map((s) => s.id).filter((s) => next.has(s)))
  }

  return (
    <div className="space-y-5">
      {TRACKS.map((t, ti) => {
        const sets = SETS.filter((s) => s.track === t.id && !s.auto)
        const onCount = sets.filter((s) => selected.has(s.id)).length
        const all = onCount === sets.length
        return (
          <section key={t.id} className="enter" style={stagger(ti)} aria-labelledby={`track-${t.id}`}>
            <div className="mb-2 flex items-center gap-3">
              <span className={cx('flex size-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold transition-colors duration-200', onCount ? 'bg-ink text-lime' : 'border border-zinc-200 bg-white')}>{t.code}</span>
              <h3 id={`track-${t.id}`} className="min-w-0 flex-1 font-semibold">
                {t.label}
                <span className="ml-2 text-sm font-normal text-zinc-500">
                  {onCount} of {sets.length}
                </span>
              </h3>
              <button type="button" className="btn btn-sm" onClick={() => setTrack(t.id, !all)}>
                {all ? 'None' : 'All'}
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {sets.map((s) => {
                const on = selected.has(s.id)
                const recommended = s.defaultFor.includes(level)
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => toggle(s.id)}
                    className={cx('press flex items-start gap-3 rounded-2xl border p-3 text-left', on ? 'border-ink bg-lime/70' : 'border-dashed border-zinc-300 hover:bg-zinc-50')}
                  >
                    <span className={cx('mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors duration-150', on ? 'border-ink bg-ink text-white' : 'border-zinc-300 bg-white')}>{on && <Check className="size-3" strokeWidth={3} />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-medium">{s.label}</span>
                        {recommended && <span className="rounded-md bg-white/80 px-1.5 py-0.5 text-[11px] font-medium text-zinc-600 ring-1 ring-zinc-200">Recommended</span>}
                      </span>
                      <span className="mt-0.5 block text-sm text-pretty text-zinc-600">{s.description}</span>
                    </span>
                    <span className="shrink-0 text-sm tabular-nums text-zinc-500">{countOf(s.id)}</span>
                  </button>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}
