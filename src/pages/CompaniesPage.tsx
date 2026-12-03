import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ArrowUpRight, Check, Plus, Search } from 'lucide-react'
import type { AppData } from '../hooks/useAppData'
import { COMPANIES, COMPANY_SOURCE } from '../data/companies'
import { saveSettings } from '../db/db'
import { CompanyLogo } from '../components/Companies'
import { Empty, PageHeader, Segmented, cx, stagger } from '../components/bits'
import { toast } from '../components/Toast'
import type { Question } from '../types'

type Filter = 'all' | 'targets'

export function CompaniesPage({ data }: { data: AppData }) {
  const { questions, cardById, settings } = data
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>(settings.companies.length ? 'targets' : 'all')
  const targets = useMemo(() => new Set(settings.companies), [settings.companies])

  const byCompany = useMemo(() => {
    const m = new Map<string, Question[]>()
    for (const q of questions) for (const id of Object.keys(q.companies ?? {})) (m.get(id) ?? m.set(id, []).get(id)!).push(q)
    return m
  }, [questions])

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return COMPANIES.filter((c) => (filter === 'all' || targets.has(c.id)) && (!needle || c.name.toLowerCase().includes(needle)))
      .map((c) => {
        const qs = byCompany.get(c.id) ?? []
        const top = [...qs].sort((a, b) => (b.companies?.[c.id] ?? 0) - (a.companies?.[c.id] ?? 0))
        return {
          c,
          total: qs.length,
          started: qs.filter((q) => cardById.has(q.id)).length,
          diff: { easy: qs.filter((q) => q.difficulty === 'easy').length, medium: qs.filter((q) => q.difficulty === 'medium').length, hard: qs.filter((q) => q.difficulty === 'hard').length },
          top: top.slice(0, 3),
        }
      })
      .sort((a, b) => Number(targets.has(b.c.id)) - Number(targets.has(a.c.id)))
  }, [query, filter, targets, byCompany, cardById])

  const toggle = async (id: string, name: string) => {
    const on = targets.has(id)
    await saveSettings({ companies: on ? settings.companies.filter((x) => x !== id) : [...settings.companies, id] })
    toast(on ? `Removed ${name} from your targets` : `${name} added. Its questions now join your plan, most asked first.`)
  }

  return (
    <div className="panel p-5 sm:p-8">
      <PageHeader
        title="Companies"
        sub={
          <>
            What {COMPANIES.length} companies asked recently, from the{' '}
            <a className="underline underline-offset-2 hover:text-ink" href={COMPANY_SOURCE} target="_blank" rel="noopener noreferrer">
              community list
            </a>
            . Target a company to add its questions to your plan.
          </>
        }
      />

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/10 sm:max-w-80">
          <Search className="size-4 shrink-0 text-zinc-400" />
          <input autoComplete="off" data-1p-ignore data-lpignore="true" data-form-type="other" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search companies" aria-label="Search companies" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
        </label>
        <Segmented<Filter>
          options={[
            ['targets', `Your targets · ${settings.companies.length}`],
            ['all', `All · ${COMPANIES.length}`],
          ]}
          value={filter}
          onChange={setFilter}
        />
      </div>

      {rows.length === 0 ? (
        <div className="mt-6">
          {filter === 'targets' && !query ? (
            <Empty title="No target companies yet">
              <button className="btn btn-sm mt-3" onClick={() => setFilter('all')}>
                Browse all companies
              </button>
            </Empty>
          ) : (
            <Empty title={`No company matches “${query.trim()}”`} />
          )}
        </div>
      ) : (
        <ul className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {rows.map(({ c, total, started, diff, top }, i) => {
            const on = targets.has(c.id)
            return (
              <li key={c.id} style={stagger(Math.min(i, 12))} className={cx('enter flex flex-col rounded-2xl border p-4', on ? 'border-ink' : 'border-dashed border-zinc-300')}>
                <div className="flex items-center gap-3">
                  <CompanyLogo id={c.id} size={40} className="rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{c.name}</div>
                    <div className="text-xs text-zinc-500">
                      {total} questions · {c.window}
                    </div>
                  </div>
                  <button className={cx('btn btn-sm', on && 'btn-primary')} onClick={() => toggle(c.id, c.name)} aria-pressed={on}>
                    {on ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}
                    {on ? 'Target' : 'Add target'}
                  </button>
                </div>

                <div className="mt-4 flex items-center gap-3 text-xs text-zinc-600">
                  <span className="min-w-0 flex-1">
                    <span className="block h-1.5 overflow-hidden rounded-full bg-zinc-100">
                      <span className="block h-full rounded-full bg-brand transition-[width] duration-500 ease-snappy" style={{ width: `${total ? (started / total) * 100 : 0}%` }} />
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {started} / {total} started
                  </span>
                </div>
                <div className="mt-2 flex gap-3 text-xs text-zinc-500">
                  <span>
                    <span className="text-emerald-700">{diff.easy}</span> easy
                  </span>
                  <span>
                    <span className="text-amber-700">{diff.medium}</span> medium
                  </span>
                  <span>
                    <span className="text-red-700">{diff.hard}</span> hard
                  </span>
                </div>

                {top.length > 0 && (
                  <div className="mt-3 border-t border-dashed border-zinc-200 pt-3">
                    <div className="text-xs text-zinc-500">Most asked</div>
                    <ol className="mt-1.5 space-y-1">
                      {top.map((q) => (
                        <li key={q.id} className="truncate text-sm">
                          {q.title}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                <Link to={`/browse?company=${c.id}`} className="press group mt-4 inline-flex items-center gap-1 self-start text-sm font-medium text-brand hover:underline">
                  See all {total} questions
                  <ArrowUpRight className="size-3.5 transition-transform duration-200 ease-snappy group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
