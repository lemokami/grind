import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Check, ChevronDown, NotebookPen, Plus, X } from 'lucide-react'
import type { AppData } from '../hooks/useAppData'
import { LEVELS, RATING_LABELS, TRACKS, type CardRecord, type Difficulty, type Level, type Question, type ReviewRecord, type Track } from '../types'
import { SETS, SET_BY_ID, planOf } from '../data/sets'
import { SUGGEST_URL } from '../components/Credit'
import { COMPANIES, COMPANY_BY_ID } from '../data/companies'
import { LISTS } from '../data'
import { matches, termsOf } from '../lib/search'
import { addCustomQuestion, deleteCustomQuestion, resetQuestion, setHidden } from '../lib/actions'
import { ReviewPanel } from '../components/ReviewPanel'
import { QuestionRow } from '../components/QuestionRow'
import { DifficultyPill, Empty, PageHeader, Pill, Segmented, StatusPill, cx, stagger, statusOf, trackOf, type Status } from '../components/bits'
import { Select } from '../components/Select'
import { AskedAt, CompanyLogo } from '../components/Companies'
import { topicLabel, topicOf, topicsFor } from '../lib/topics'
import { formatInterval, daysBetween, startOfDay } from '../lib/dates'

const PAGE = 60

type View = 'roadmap' | 'list' | 'struggled'

export function Browse({ data }: { data: AppData }) {
  const { questions, settings, questionById } = data
  const [params, setParams] = useSearchParams()
  const listParams = ['q', 'company', 'set', 'list', 'add', 'focus'].some((k) => params.has(k))
  const view: View = (['roadmap', 'list', 'struggled'] as View[]).find((v) => v === params.get('view')) ?? (listParams ? 'list' : 'roadmap')
  const setView = (v: View) => {
    const next = new URLSearchParams()
    next.set('view', v)
    if (params.get('track')) next.set('track', params.get('track')!)
    setParams(next, { replace: true })
  }
  const [openId, setOpenId] = useState<string | null>(null)
  const [adding, setAdding] = useState(params.get('add') === '1')
  const open = openId ? questionById.get(openId) : undefined

  return (
    <div className="panel space-y-5 p-6 sm:p-7">
      <PageHeader title="Questions" sub={view === 'roadmap' ? 'Work through each topic in order. Your plan, grouped the way people usually learn it.' : view === 'struggled' ? 'Everything you last rated Again or Hard, so you can see your weak spots in one place.' : `Search and filter all ${questions.length} questions.`}>
        <Segmented<View>
          value={view}
          onChange={setView}
          options={[
            ['roadmap', 'Roadmap'],
            ['list', 'All'],
            ['struggled', 'Struggled'],
          ]}
        />
        <button className={adding ? 'btn h-10 px-4' : 'btn btn-primary h-10 px-4'} onClick={() => setAdding((a) => !a)}>
          {adding ? (
            <>
              <X className="size-4" /> Cancel
            </>
          ) : (
            <>
              <Plus className="size-4" /> Add your own
            </>
          )}
        </button>
      </PageHeader>

      {adding && <AddCustom onDone={() => setAdding(false)} />}

      {view === 'roadmap' && <Roadmap data={data} onOpen={setOpenId} />}
      {view === 'list' && <AllQuestions data={data} onOpen={setOpenId} />}
      {view === 'struggled' && <Struggled data={data} onOpen={setOpenId} />}

      {open && <ReviewPanel question={open} card={data.cardById.get(open.id)} settings={settings} onClose={() => setOpenId(null)} />}
    </div>
  )
}

const dueText = (card: CardRecord, today: Date) => {
  const d = daysBetween(today, card.due)
  return d <= 0 ? 'Due now' : `Due in ${formatInterval(d)}`
}

/* ---------------------------------------------------------------- roadmap */

function Roadmap({ data, onOpen }: { data: AppData; onOpen: (id: string) => void }) {
  const { questions, cardById, settings } = data
  const [params, setParams] = useSearchParams()
  const plan = planOf(settings)
  const tracks = TRACKS.filter((t) => plan.tracks.includes(t.id))
  const paramTrack = params.get('track') as Track | null
  const track: Track = paramTrack && TRACKS.some((t) => t.id === paramTrack) ? paramTrack : (tracks[0]?.id ?? 'dsa')
  const setTrack = (t: Track) => {
    const next = new URLSearchParams(params)
    next.set('track', t)
    setParams(next, { replace: true })
    setSource('plan')
  }
  const [source, setSource] = useState('plan')
  const hidden = useMemo(() => new Set(settings.hiddenIds), [settings.hiddenIds])
  const today = startOfDay(new Date())

  const pool = useMemo(
    () =>
      questions.filter((q) => {
        if (q.track !== track || hidden.has(q.id)) return false
        if (settings.hidePremium && q.premium && !cardById.has(q.id)) return false
        if (source === 'plan') return plan.has(q) || cardById.has(q.id)
        if (source === 'all') return true
        if (source.startsWith('list:')) return q.lists.includes(source.slice(5))
        if (source.startsWith('co:')) return q.companies?.[source.slice(3)] != null
        return true
      }),
    [questions, track, hidden, settings, cardById, source], // eslint-disable-line react-hooks/exhaustive-deps
  )

  const groups = useMemo(() => {
    const by = new Map<string, Question[]>()
    for (const q of pool) {
      const t = topicOf(q)
      ;(by.get(t) ?? by.set(t, []).get(t)!).push(q)
    }
    const co = source.startsWith('co:') ? source.slice(3) : null
    return topicsFor(track)
      .filter((t) => by.has(t.id))
      .map((t) => {
        const qs = by.get(t.id)!.sort((a, b) => (co ? (b.companies?.[co] ?? 0) - (a.companies?.[co] ?? 0) : 0) || a.order - b.order)
        const started = qs.filter((q) => cardById.has(q.id)).length
        const mastered = qs.filter((q) => statusOf(cardById.get(q.id)) === 'mastered').length
        return { ...t, qs, started, mastered }
      })
  }, [pool, track, cardById, source])

  const current = groups.find((g) => g.started < g.qs.length)?.id
  const [openGroups, setOpenGroups] = useState<Set<string> | null>(null)
  const isOpen = (id: string) => (openGroups ? openGroups.has(id) : id === current)
  const toggle = (id: string) => {
    const next = new Set(openGroups ?? (current ? [current] : []))
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setOpenGroups(next)
  }

  const total = pool.length
  const started = pool.filter((q) => cardById.has(q.id)).length

  // Sources: your plan, the curated lists that have questions in this track, and companies.
  const listOptions = Object.entries(LISTS)
    .filter(([k]) => k !== 'company' && questions.some((q) => q.track === track && q.lists.includes(k)))
    .map(([k, v]) => ({ value: `list:${k}`, label: v }))
  const companyOptions = (ids: string[]) =>
    ids
      .map((id) => COMPANY_BY_ID.get(id)!)
      .filter((c) => c && questions.some((q) => q.track === track && q.companies?.[c.id] != null))
      .map((c) => ({ value: `co:${c.id}`, label: c.name, icon: <CompanyLogo id={c.id} size={16} /> }))

  return (
    <div className="space-y-4">
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Track">
        {tracks.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={track === t.id}
            onClick={() => setTrack(t.id)}
            className={cx('press flex shrink-0 items-center gap-2 rounded-xl border py-1.5 pl-1.5 pr-3 text-sm font-medium', track === t.id ? 'border-ink bg-ink text-white' : 'border-zinc-200 hover:bg-zinc-50')}
          >
            <span className={cx('flex h-6 min-w-6 items-center justify-center rounded-md px-1 text-[10px] font-semibold', track === t.id ? 'bg-lime text-ink' : 'bg-zinc-100')}>{t.code}</span>
            {t.short}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Select
          className="w-full sm:w-64"
          label="Questions from"
          value={source}
          onChange={setSource}
          options={[
            { value: 'plan', label: 'Your plan' },
            { value: 'all', label: 'Every question in this track' },
            ...(listOptions.length ? [{ label: 'Lists', options: listOptions }] : []),
            ...(companyOptions(settings.companies).length ? [{ label: 'Your target companies', options: companyOptions(settings.companies) }] : []),
            ...(companyOptions(COMPANIES.map((c) => c.id)).length ? [{ label: 'All companies', options: companyOptions(COMPANIES.map((c) => c.id)) }] : []),
          ]}
        />
        <div className="flex items-center gap-3 text-sm text-zinc-500">
          <span className="tabular-nums">
            {started} of {total} started · {groups.filter((g) => g.started === g.qs.length).length} of {groups.length} topics done
          </span>
          <button className="btn btn-sm" onClick={() => setOpenGroups(new Set(openGroups && openGroups.size === groups.length ? [] : groups.map((g) => g.id)))}>
            {openGroups && openGroups.size === groups.length ? 'Collapse all' : 'Expand all'}
          </button>
        </div>
      </div>

      {groups.length === 0 ? (
        <Empty title="Nothing here yet">Pick another source, or add this track's sets in Settings.</Empty>
      ) : (
        <ol className="relative space-y-3">
          {/* the path line joining the topics */}
          <span aria-hidden className="absolute bottom-6 left-[27px] top-6 w-px border-l-2 border-dashed border-zinc-200" />
          {groups.map((g, i) => {
            const done = g.started === g.qs.length
            const here = g.id === current
            const expanded = isOpen(g.id)
            const learning = g.started - g.mastered
            const next = g.qs.find((q) => !cardById.has(q.id))
            return (
              <li key={g.id} className="enter relative" style={stagger(Math.min(i, 10))}>
                <div className={cx('rounded-2xl border bg-white transition-colors duration-200', here ? 'border-ink' : 'border-dashed border-zinc-300')}>
                  <button className="press flex w-full items-center gap-4 rounded-2xl p-3 pr-4 text-left hover:bg-zinc-50/70" onClick={() => toggle(g.id)} aria-expanded={expanded}>
                    <span className={cx('relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold', done ? 'bg-lime text-ink' : here ? 'bg-ink text-white' : 'border-2 border-zinc-200 bg-white text-zinc-500')}>
                      {done ? <Check className="size-4" /> : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2">
                        <span className="font-semibold">{g.label}</span>
                        {here && <Pill tone="violet">You're here</Pill>}
                      </span>
                      <span className="mt-1.5 flex items-center gap-3">
                        <span className="flex h-1.5 w-full max-w-56 overflow-hidden rounded-full bg-zinc-100" aria-hidden>
                          <span className="h-full bg-emerald-500 transition-[width] duration-500 ease-snappy" style={{ width: `${(g.mastered / g.qs.length) * 100}%` }} />
                          <span className="h-full bg-brand transition-[width] duration-500 ease-snappy" style={{ width: `${(learning / g.qs.length) * 100}%` }} />
                        </span>
                        <span className="shrink-0 text-xs text-zinc-500 tabular-nums">
                          {g.started}/{g.qs.length}
                          {g.mastered ? ` · ${g.mastered} mastered` : ''}
                        </span>
                      </span>
                      {!expanded && next && here && <span className="mt-1 block truncate text-xs text-zinc-500">Next: {next.title}</span>}
                    </span>
                    <ChevronDown className={cx('size-4 shrink-0 text-zinc-400 transition-transform duration-200 ease-snappy', expanded && 'rotate-180')} />
                  </button>
                  {expanded && (
                    <ul className="enter space-y-1 border-t border-dashed border-zinc-200 p-2 sm:pl-14" style={{ animationDuration: '260ms' }}>
                      {g.qs.map((q, k) => (
                        <TopicRow key={q.id} q={q} n={k + 1} card={cardById.get(q.id)} today={today} targets={settings.companies} onOpen={() => onOpen(q.id)} />
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}

function TopicRow({ q, n, card, today, targets, onOpen }: { q: Question; n: number; card?: CardRecord; today: Date; targets: string[]; onOpen: () => void }) {
  const s = statusOf(card)
  return (
    <li>
      <button onClick={onOpen} className="press group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-[#f5f6fb]">
        <span className={cx('size-2.5 shrink-0 rounded-full', s === 'mastered' ? 'bg-emerald-500' : s === 'learning' ? 'bg-brand' : 'border-2 border-zinc-300')} title={s[0].toUpperCase() + s.slice(1)} />
        <span className="hidden w-5 shrink-0 text-xs text-zinc-400 tabular-nums sm:block">{n}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium transition-colors duration-150 group-hover:text-brand">{q.title}</span>
          <span className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500 sm:hidden">
            <DifficultyPill d={q.difficulty} />
            {card && dueText(card, today)}
          </span>
        </span>
        {card?.notes && <NotebookPen className="size-3.5 shrink-0 text-zinc-400" aria-label="Has notes" />}
        {q.premium && <span className="hidden text-xs text-brand sm:inline">Premium</span>}
        <span className="hidden sm:flex">
          <AskedAt q={q} targets={targets} max={2} size={16} />
        </span>
        <span className="hidden w-16 sm:block">
          <DifficultyPill d={q.difficulty} />
        </span>
        <span className="hidden w-24 text-right text-xs text-zinc-500 sm:block">{card ? dueText(card, today) : 'New'}</span>
      </button>
    </li>
  )
}

/* ---------------------------------------------------------------- struggled */

function Struggled({ data, onOpen }: { data: AppData; onOpen: (id: string) => void }) {
  const { reviews, questionById, cardById, settings } = data
  const today = startOfDay(new Date())
  const items = useMemo(() => {
    const last = new Map<string, ReviewRecord>()
    for (const r of reviews) {
      const prev = last.get(r.questionId)
      if (!prev || r.reviewedAt > prev.reviewedAt) last.set(r.questionId, r)
    }
    return [...last.values()]
      .filter((r) => r.rating <= 2 && questionById.has(r.questionId))
      .sort((a, b) => a.rating - b.rating || b.reviewedAt.getTime() - a.reviewedAt.getTime())
      .map((r) => ({ r, q: questionById.get(r.questionId)! }))
  }, [reviews, questionById])

  // Weak topics: where the struggles cluster.
  const topics = useMemo(() => {
    const m = new Map<string, { track: Track; id: string; n: number }>()
    for (const { q } of items) {
      const k = `${q.track}|${topicOf(q)}`
      const e = m.get(k) ?? { track: q.track, id: topicOf(q), n: 0 }
      e.n++
      m.set(k, e)
    }
    return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 6)
  }, [items])

  if (!items.length)
    return (
      <Empty title="Nothing here yet">
        Questions you rate <b>Again</b> or <b>Hard</b> collect here, so you can see your weak spots in one place.
      </Empty>
    )

  return (
    <div className="space-y-4">
      {topics.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-zinc-500">Weakest topics:</span>
          {topics.map((t) => (
            <span key={`${t.track}|${t.id}`} className="rounded-lg bg-[#f5f6fb] px-2.5 py-1">
              {trackOf(t.track).code} · {topicLabel(t.track, t.id)} <span className="text-zinc-500">×{t.n}</span>
            </span>
          ))}
        </div>
      )}
      <ul className="space-y-2.5">
        {items.map(({ r, q }, i) => {
          const card = cardById.get(q.id)
          return (
            <QuestionRow
              key={q.id}
              index={i}
              targets={settings.companies}
              question={q}
              card={card}
              onOpen={() => onOpen(q.id)}
              right={
                <div className="flex shrink-0 items-center gap-1 pl-13 sm:pl-0">
                  <Pill tone={r.rating === 1 ? 'amber' : 'neutral'}>
                    {RATING_LABELS[r.rating]} · {formatInterval(Math.max(0, daysBetween(startOfDay(r.reviewedAt), today)))} ago
                  </Pill>
                  {card && <Pill>{dueText(card, today)}</Pill>}
                </div>
              }
            />
          )
        })}
      </ul>
    </div>
  )
}

/* ---------------------------------------------------------------- all questions */

function AllQuestions({ data, onOpen }: { data: AppData; onOpen: (id: string) => void }) {
  const { questions, cardById, settings } = data
  const [params] = useSearchParams()
  const [track, setTrack] = useState<Track | 'all'>(TRACKS.some((t) => t.id === params.get('track')) ? (params.get('track') as Track) : 'all')
  // A search from the top bar, or a company link, looks through everything, not just your plan.
  const [scope, setScope] = useState<string>(params.get('set') && SET_BY_ID.has(params.get('set')!) ? params.get('set')! : params.get('q') || params.get('company') ? 'all' : 'plan')
  const [list, setList] = useState<string>(params.get('list') && LISTS[params.get('list')!] ? params.get('list')! : 'all')
  const [status, setStatus] = useState<Status | 'all' | 'hidden'>('all')
  const [company, setCompany] = useState<string>(COMPANY_BY_ID.has(params.get('company') ?? '') ? params.get('company')! : 'all')
  const [query, setQuery] = useState(params.get('q') ?? '')
  const [limit, setLimit] = useState(PAGE)

  const hidden = useMemo(() => new Set(settings.hiddenIds), [settings.hiddenIds])

  const filtered = useMemo(() => {
    const terms = termsOf(query)
    const plan = planOf(settings)
    return questions
      .filter((x) => track === 'all' || x.track === track)
      .filter((x) => (scope === 'plan' ? plan.has(x) || cardById.has(x.id) : scope === 'all' ? true : x.set === scope))
      .filter((x) => list === 'all' || x.lists.includes(list))
      .filter((x) => company === 'all' || x.companies?.[company] != null)
      .filter((x) => (status === 'hidden' ? hidden.has(x.id) : !hidden.has(x.id) && (status === 'all' || statusOf(cardById.get(x.id)) === status)))
      .filter((x) => !settings.hidePremium || !x.premium || cardById.has(x.id))
      .filter((x) => !terms.length || matches(x, terms))
      .sort((a, b) => (company !== 'all' ? (b.companies?.[company] ?? 0) - (a.companies?.[company] ?? 0) : 0) || TRACKS.findIndex((t) => t.id === a.track) - TRACKS.findIndex((t) => t.id === b.track) || a.order - b.order)
  }, [questions, track, scope, list, company, status, query, hidden, cardById, settings])

  const today = startOfDay(new Date())

  return (
    <>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_repeat(5,minmax(0,150px))]">
        <input autoComplete="off" data-1p-ignore data-lpignore="true" data-form-type="other" autoFocus={params.get('focus') === '1'} className="input w-full sm:col-span-2 xl:col-span-1" placeholder="Search title, topic, company, source…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search" />
        <Select label="Track" value={track} onChange={setTrack} options={[{ value: 'all' as const, label: 'All tracks' }, ...TRACKS.map((t) => ({ value: t.id, label: t.label }))]} />
        <Select
          label="Question set"
          value={scope}
          onChange={setScope}
          options={[{ value: 'plan', label: 'In my plan' }, { value: 'all', label: 'All questions' }, ...TRACKS.map((t) => ({ label: t.short, options: SETS.filter((x) => x.track === t.id).map((x) => ({ value: x.id, label: x.label })) }))]}
        />
        <Select label="List" value={list} onChange={setList} options={[{ value: 'all', label: 'All lists' }, ...Object.entries(LISTS).map(([k, v]) => ({ value: k, label: v }))]} />
        <Select
          label="Company"
          value={company}
          onChange={setCompany}
          options={[
            { value: 'all', label: 'Any company' },
            ...(settings.companies.length ? [{ label: 'Your targets', options: settings.companies.map((id) => ({ value: id, label: COMPANY_BY_ID.get(id)?.name ?? id, icon: <CompanyLogo id={id} size={16} /> })) }] : []),
            { label: 'All companies', options: COMPANIES.map((c) => ({ value: c.id, label: c.name, icon: <CompanyLogo id={c.id} size={16} /> })) },
          ]}
        />
        <Select<Status | 'all' | 'hidden'>
          label="Status"
          value={status}
          onChange={setStatus}
          options={[
            { value: 'all', label: 'Any status' },
            { value: 'new', label: 'New' },
            { value: 'learning', label: 'Learning' },
            { value: 'mastered', label: 'Mastered' },
            { value: 'hidden', label: 'Hidden' },
          ]}
        />
      </div>
      <p className="text-sm text-zinc-500">
        {filtered.length} of {questions.length} questions
      </p>

      {filtered.length === 0 ? (
        <Empty title="No questions match these filters">
          Missing a question you want to practise? Add your own above, or{' '}
          <a className="underline underline-offset-2" href={SUGGEST_URL} target="_blank" rel="noopener noreferrer">
            suggest it for everyone
          </a>
          .
        </Empty>
      ) : (
        <ul className="space-y-2.5">
          {filtered.slice(0, limit).map((q, i) => {
            const card = cardById.get(q.id)
            const isHidden = hidden.has(q.id)
            return (
              <QuestionRow
                key={q.id}
                index={i}
                targets={settings.companies}
                question={q}
                card={card}
                onOpen={() => onOpen(q.id)}
                right={
                  <div className="flex w-full shrink-0 flex-wrap items-center justify-between gap-2 pl-13 sm:w-auto sm:justify-end sm:pl-0">
                    <div className="flex items-center gap-1">
                      <StatusPill card={card} />
                      {card && <Pill>{dueText(card, today)}</Pill>}
                    </div>
                    <div className="flex gap-1">
                      <button className="btn btn-sm" onClick={() => onOpen(q.id)}>
                        {card ? 'Review now' : 'Start'}
                      </button>
                      <button className="btn btn-sm" onClick={() => setHidden(q.id, !isHidden)} title={isHidden ? 'Show in queues again' : 'Never show this in Today'}>
                        {isHidden ? 'Unhide' : 'Hide'}
                      </button>
                      {card && (
                        <button className="btn btn-sm" onClick={() => confirm(`Reset progress for "${q.title}"? It becomes new again.`) && resetQuestion(q.id)}>
                          Reset
                        </button>
                      )}
                      {q.custom && (
                        <button className="btn btn-sm btn-danger" onClick={() => confirm(`Delete "${q.title}"?`) && deleteCustomQuestion(q.id)}>
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                }
              />
            )
          })}
        </ul>
      )}
      {filtered.length > limit && (
        <div className="text-center">
          <button className="btn" onClick={() => setLimit((l) => l + PAGE)}>
            Show more ({filtered.length - limit} left)
          </button>
        </div>
      )}
    </>
  )
}

function AddCustom({ onDone }: { onDone: () => void }) {
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [prompt, setPrompt] = useState('')
  const [track, setTrack] = useState<Track>('dsa')
  const [difficulty, setDifficulty] = useState<Difficulty | ''>('medium')
  const [level, setLevel] = useState<Level>('junior')
  const validUrl = !url || /^https?:\/\//.test(url)

  return (
    <form
      className="dashed grid gap-4 p-5 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!title.trim() || !validUrl) return
        await addCustomQuestion({
          title: title.trim(),
          url: url.trim() || undefined,
          prompt: prompt.trim() || undefined,
          track,
          difficulty: difficulty || undefined,
          level,
          lists: [],
          tags: ['custom'],
        })
        onDone()
      }}
    >
      <label className="block sm:col-span-2">
        <span className="label">Title</span>
        <input className="input mt-1 w-full" required value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label className="block sm:col-span-2">
        <span className="label">Link (optional)</span>
        <input className="input mt-1 w-full" type="url" placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
      </label>
      <label className="block sm:col-span-2">
        <span className="label">Prompt / notes (optional)</span>
        <input className="input mt-1 w-full" value={prompt} onChange={(e) => setPrompt(e.target.value)} />
      </label>
      <div>
        <span className="label">Track</span>
        <Select className="mt-1" label="Track" value={track} onChange={setTrack} options={TRACKS.map((t) => ({ value: t.id, label: t.label }))} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <span className="label">Difficulty</span>
          <Select<Difficulty | ''>
            className="mt-1"
            label="Difficulty"
            value={difficulty}
            onChange={setDifficulty}
            options={[
              { value: '', label: '—' },
              { value: 'easy', label: 'Easy' },
              { value: 'medium', label: 'Medium' },
              { value: 'hard', label: 'Hard' },
            ]}
          />
        </div>
        <div>
          <span className="label">Level</span>
          <Select className="mt-1" label="Level" value={level} onChange={setLevel} options={LEVELS.map((l) => ({ value: l.id, label: l.label }))} />
        </div>
      </div>
      <div className="sm:col-span-2">
        <button className="btn btn-primary h-11 px-5" type="submit" disabled={!title.trim() || !validUrl}>
          Add question
        </button>
        <span className="ml-3 text-xs text-zinc-500">Custom questions are introduced before seeded ones.</span>
      </div>
    </form>
  )
}
