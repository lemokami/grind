import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Plus, X } from 'lucide-react'
import type { AppData } from '../hooks/useAppData'
import { LEVELS, TRACKS, type Difficulty, type Level, type Question, type Track } from '../types'
import { SETS, SET_BY_ID, planOf } from '../data/sets'
import { SUGGEST_URL } from '../components/Credit'
import { COMPANIES, COMPANY_BY_ID } from '../data/companies'
import { LISTS, SOURCE_LABELS } from '../data'
import { addCustomQuestion, deleteCustomQuestion, resetQuestion, setHidden } from '../lib/actions'
import { ReviewPanel } from '../components/ReviewPanel'
import { QuestionRow } from '../components/QuestionRow'
import { Empty, PageHeader, Pill, StatusPill, statusOf, type Status } from '../components/bits'
import { formatInterval, daysBetween, startOfDay } from '../lib/dates'

const PAGE = 60

const searchCache = new WeakMap<Question, string>()
/** Everything a question can be found by: title, track, source, lists, set, tags, difficulty. */
function searchText(q: Question) {
  let t = searchCache.get(q)
  if (!t) {
    const track = TRACKS.find((x) => x.id === q.track)
    t = [q.title, track?.label, track?.code, SOURCE_LABELS[q.source], ...q.lists.map((l) => LISTS[l] ?? l), q.set && SET_BY_ID.get(q.set)?.label, ...q.tags.map((x) => x.replace(/-/g, ' ')), q.difficulty, q.premium && 'premium', q.prompt]
      .filter(Boolean)
      .join(' · ')
      .toLowerCase()
    searchCache.set(q, t)
  }
  return t
}

export function Browse({ data }: { data: AppData }) {
  const { questions, cardById, settings, questionById } = data
  const [params] = useSearchParams()
  const [track, setTrack] = useState<Track | 'all'>(TRACKS.some((t) => t.id === params.get('track')) ? (params.get('track') as Track) : 'all')
  // A search from the top bar looks through everything, not just your plan.
  const [scope, setScope] = useState<string>(params.get('set') && SET_BY_ID.has(params.get('set')!) ? params.get('set')! : params.get('q') ? 'all' : 'plan')
  const [list, setList] = useState<string>(params.get('list') && LISTS[params.get('list')!] ? params.get('list')! : 'all')
  const [status, setStatus] = useState<Status | 'all' | 'hidden'>('all')
  const [company, setCompany] = useState<string>(COMPANY_BY_ID.has(params.get('company') ?? '') ? params.get('company')! : 'all')
  const [query, setQuery] = useState(params.get('q') ?? '')
  const [limit, setLimit] = useState(PAGE)
  const [openId, setOpenId] = useState<string | null>(null)
  const [adding, setAdding] = useState(params.get('add') === '1')

  const hidden = useMemo(() => new Set(settings.hiddenIds), [settings.hiddenIds])

  const filtered = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const plan = planOf(settings)
    return questions
      .filter((x) => track === 'all' || x.track === track)
      .filter((x) => (scope === 'plan' ? plan.has(x) || cardById.has(x.id) : scope === 'all' ? true : x.set === scope))
      .filter((x) => list === 'all' || x.lists.includes(list))
      .filter((x) => company === 'all' || x.companies?.[company] != null)
      .filter((x) => (status === 'hidden' ? hidden.has(x.id) : !hidden.has(x.id) && (status === 'all' || statusOf(cardById.get(x.id)) === status)))
      .filter((x) => !settings.hidePremium || !x.premium || cardById.has(x.id))
      .filter((x) => !terms.length || terms.every((t) => searchText(x).includes(t)))
      .sort((a, b) => (company !== 'all' ? (b.companies?.[company] ?? 0) - (a.companies?.[company] ?? 0) : 0) || TRACKS.findIndex((t) => t.id === a.track) - TRACKS.findIndex((t) => t.id === b.track) || a.order - b.order)
  }, [questions, track, scope, list, company, status, query, hidden, cardById, settings])

  const open = openId ? questionById.get(openId) : undefined
  const today = startOfDay(new Date())

  return (
    <div className="panel space-y-5 p-6 sm:p-7">
      <PageHeader title="Questions" sub={`${filtered.length} of ${questions.length} questions`}>
        <button className={adding ? 'btn h-12 px-5' : 'btn btn-primary h-12 px-5'} onClick={() => setAdding((a) => !a)}>
          {adding ? (
            <>
              <X className="size-4" /> Cancel
            </>
          ) : (
            <>
              <Plus className="size-4" /> Add your own question
            </>
          )}
        </button>
      </PageHeader>

      {adding && <AddCustom onDone={() => setAdding(false)} />}

      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_repeat(5,auto)]">
        <input autoComplete="off" data-1p-ignore data-lpignore="true" data-form-type="other" autoFocus={params.get('focus') === '1'} className="input w-full sm:col-span-2 xl:col-span-1" placeholder="Search title, list, tag, source…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search" />
        <select className="input w-full" value={track} onChange={(e) => setTrack(e.target.value as Track | 'all')} aria-label="Track">
          <option value="all">All tracks</option>
          {TRACKS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
        <select className="input w-full" value={scope} onChange={(e) => setScope(e.target.value)} aria-label="Question set">
          <option value="plan">In my plan</option>
          <option value="all">All questions</option>
          {TRACKS.map((t) => (
            <optgroup key={t.id} label={t.label}>
              {SETS.filter((x) => x.track === t.id).map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <select className="input w-full" value={list} onChange={(e) => setList(e.target.value)} aria-label="List">
          <option value="all">All lists</option>
          {Object.entries(LISTS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select className="input w-full" value={company} onChange={(e) => setCompany(e.target.value)} aria-label="Company">
          <option value="all">Any company</option>
          {settings.companies.length > 0 && (
            <optgroup label="Your targets">
              {settings.companies.map((id) => (
                <option key={id} value={id}>
                  {COMPANY_BY_ID.get(id)?.name}
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label="All companies">
            {COMPANIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </optgroup>
        </select>
        <select className="input w-full" value={status} onChange={(e) => setStatus(e.target.value as Status | 'all' | 'hidden')} aria-label="Status">
          <option value="all">Any status</option>
          <option value="new">New</option>
          <option value="learning">Learning</option>
          <option value="mastered">Mastered (≥21d interval)</option>
          <option value="hidden">Hidden</option>
        </select>
      </div>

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
                onOpen={() => setOpenId(q.id)}
                right={
                  <div className="flex w-full shrink-0 flex-wrap items-center justify-between gap-2 pl-13 sm:w-auto sm:justify-end sm:pl-0">
                    <div className="flex items-center gap-1">
                      <StatusPill card={card} />
                      {card && <Pill>{daysBetween(today, card.due) <= 0 ? 'Due now' : `Due in ${formatInterval(daysBetween(today, card.due))}`}</Pill>}
                    </div>
                    <div className="flex gap-1">
                      <button className="btn btn-sm" onClick={() => setOpenId(q.id)}>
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

      {open && <ReviewPanel question={open} card={cardById.get(open.id)} settings={settings} onClose={() => setOpenId(null)} />}
    </div>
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
      <label className="block">
        <span className="label">Track</span>
        <select className="input mt-1 w-full" value={track} onChange={(e) => setTrack(e.target.value as Track)}>
          {TRACKS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="label">Difficulty</span>
          <select className="input mt-1 w-full" value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty | '')}>
            <option value="">—</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>
        <label className="block">
          <span className="label">Level</span>
          <select className="input mt-1 w-full" value={level} onChange={(e) => setLevel(e.target.value as Level)}>
            {LEVELS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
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
