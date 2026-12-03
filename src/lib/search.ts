import { TRACKS, type Question } from '../types'
import { LISTS, SOURCE_LABELS } from '../data'
import { SET_BY_ID } from '../data/sets'
import { COMPANY_BY_ID } from '../data/companies'

const cache = new WeakMap<Question, string>()

/** Everything a question can be found by: title, track, source, lists, set, tags, companies, difficulty. */
export function searchText(q: Question) {
  let t = cache.get(q)
  if (!t) {
    const track = TRACKS.find((x) => x.id === q.track)
    t = [
      q.title,
      track?.label,
      track?.code,
      SOURCE_LABELS[q.source],
      ...q.lists.map((l) => LISTS[l] ?? l),
      q.set && SET_BY_ID.get(q.set)?.label,
      ...q.tags.map((x) => x.replace(/-/g, ' ')),
      ...Object.keys(q.companies ?? {}).map((id) => COMPANY_BY_ID.get(id)?.name),
      q.difficulty,
      q.premium && 'premium',
      q.prompt,
    ]
      .filter(Boolean)
      .join(' · ')
      .toLowerCase()
    cache.set(q, t)
  }
  return t
}

export const termsOf = (query: string) => query.trim().toLowerCase().split(/\s+/).filter(Boolean)

export const matches = (q: Question, terms: string[]) => terms.every((t) => searchText(q).includes(t))

/** Best matches first: title starts with the query, then title contains it, then anything else. */
export function searchQuestions(questions: Question[], query: string, limit = 7) {
  const terms = termsOf(query)
  if (!terms.length) return { results: [] as Question[], total: 0 }
  const needle = query.trim().toLowerCase()
  const rank = (q: Question) => {
    const title = q.title.toLowerCase()
    return title.startsWith(needle) ? 0 : title.includes(needle) ? 1 : terms.every((t) => title.includes(t)) ? 2 : 3
  }
  const all = questions.filter((q) => matches(q, terms))
  const results = all
    .map((q) => ({ q, r: rank(q) }))
    .sort((a, b) => a.r - b.r || a.q.order - b.q.order)
    .slice(0, limit)
    .map((x) => x.q)
  return { results, total: all.length }
}
