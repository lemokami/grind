import { useMemo, useState } from 'react'
import { Check, Search } from 'lucide-react'
import { COMPANIES, COMPANY_BY_ID } from '../data/companies'
import type { Question } from '../types'
import { cx, stagger } from './bits'

/** Company logo from Simple Icons, or a lettered tile in the brand colour when there isn't one. */
export function CompanyLogo({ id, size = 20, className }: { id: string; size?: number; className?: string }) {
  const c = COMPANY_BY_ID.get(id)
  if (!c) return null
  if (c.logo)
    return (
      <span className={cx('inline-flex shrink-0 items-center justify-center rounded-md bg-white ring-1 ring-zinc-200', className)} style={{ width: size, height: size }} title={c.name}>
        <svg viewBox="0 0 24 24" width={size * 0.62} height={size * 0.62} aria-hidden fill={c.logo.hex === '#FFFFFF' ? '#000' : c.logo.hex}>
          <path d={c.logo.path} />
        </svg>
      </span>
    )
  if (c.img)
    return (
      <span className={cx('inline-flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-white ring-1 ring-zinc-200', className)} style={{ width: size, height: size }} title={c.name}>
        <img src={c.img} alt="" width={size * 0.78} height={size * 0.78} className="rounded-[3px] object-contain" loading="lazy" />
      </span>
    )
  return (
    <span className={cx('inline-flex shrink-0 items-center justify-center rounded-md font-semibold text-white', className)} style={{ width: size, height: size, background: c.color, fontSize: size * 0.5 }} title={c.name} aria-hidden>
      {c.name[0]}
    </span>
  )
}

/** Up to `max` logos of companies that ask this question; target companies first. */
export function AskedAt({ q, targets = [], max = 3, size = 18 }: { q: Question; targets?: string[]; max?: number; size?: number }) {
  if (!q.companies) return null
  const ids = Object.entries(q.companies)
    .filter(([id]) => COMPANY_BY_ID.has(id))
    .sort(([a, fa], [b, fb]) => Number(targets.includes(b)) - Number(targets.includes(a)) || fb - fa)
    .map(([id]) => id)
  if (!ids.length) return null
  const names = ids.map((id) => COMPANY_BY_ID.get(id)!.name)
  return (
    <span className="inline-flex shrink-0 items-center gap-1" title={`Asked at ${names.join(', ')}`} aria-label={`Asked at ${names.join(', ')}`}>
      <span className="flex -space-x-1">
        {ids.slice(0, max).map((id) => (
          <CompanyLogo key={id} id={id} size={size} className="ring-2 ring-white" />
        ))}
      </span>
      {ids.length > max && <span className="text-xs text-zinc-500">+{ids.length - max}</span>}
    </span>
  )
}

/** Pick target companies. Shows how many questions each one adds. */
export function CompanyPicker({ value, onChange, questions }: { value: string[]; onChange: (next: string[]) => void; questions: Question[] }) {
  const [query, setQuery] = useState('')
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const q of questions) for (const id of Object.keys(q.companies ?? {})) m.set(id, (m.get(id) ?? 0) + 1)
    return m
  }, [questions])
  const selected = new Set(value)
  const list = COMPANIES.filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()))
  const toggle = (id: string) => onChange(selected.has(id) ? value.filter((x) => x !== id) : [...value, id])

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/10">
          <Search className="size-4 shrink-0 text-zinc-400" />
          <input autoComplete="off" data-1p-ignore data-lpignore="true" data-form-type="other" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search companies" aria-label="Search companies" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
        </label>
        {value.length > 0 && (
          <button type="button" className="btn btn-sm" onClick={() => onChange([])}>
            Clear ({value.length})
          </button>
        )}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {list.map((c, i) => {
          const on = selected.has(c.id)
          return (
            <button
              key={c.id}
              type="button"
              role="checkbox"
              aria-checked={on}
              onClick={() => toggle(c.id)}
              style={stagger(Math.min(i, 12))}
              className={cx('enter press flex items-center gap-2.5 rounded-xl border p-2.5 text-left', on ? 'border-ink bg-lime/70' : 'border-dashed border-zinc-300 hover:bg-zinc-50')}
            >
              <CompanyLogo id={c.id} size={28} />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-sm font-medium">{c.name}</span>
                <span className="block text-xs text-zinc-500">{counts.get(c.id) ?? 0} questions</span>
              </span>
              <span className={cx('flex size-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors duration-150', on ? 'border-ink bg-ink text-white' : 'border-zinc-300 bg-white')}>{on && <Check className="size-3" strokeWidth={3} />}</span>
            </button>
          )
        })}
        {list.length === 0 && <p className="col-span-full py-4 text-center text-sm text-zinc-500">No company matches "{query}"</p>}
      </div>
    </div>
  )
}
