import type { Difficulty, Question } from '../types'
import raw from './companies.json'

/**
 * Company-wise LeetCode questions from the community list
 * https://github.com/liquidslr/leetcode-company-wise-problems (refresh with `npm run companies`).
 */
export interface Company {
  id: string
  name: string
  /** Time window the frequencies come from. */
  window: string
  count: number
  logo?: { path: string; hex: string }
  color?: string
  /** Favicon-based logo for companies not in Simple Icons. */
  img?: string
}

interface RawQuestion {
  title: string
  difficulty: string
  topics: string[]
  companies: Record<string, number>
}

export const COMPANY_SOURCE = raw.source
export const COMPANIES: Company[] = raw.companies as Company[]
export const COMPANY_BY_ID = new Map(COMPANIES.map((c) => [c.id, c]))
const TAGGED = raw.questions as Record<string, RawQuestion>

const slugOfId = (id: string) => (id.startsWith('lc-') ? id.slice(3) : null)

/** Attach company frequencies to curated LeetCode questions. */
export function withCompanies(questions: Question[]): Question[] {
  return questions.map((q) => {
    const slug = slugOfId(q.id)
    const tagged = slug ? TAGGED[slug] : undefined
    return tagged ? { ...q, companies: tagged.companies } : q
  })
}

/** Company questions that aren't in the curated bank. They only join a plan through target companies. */
export function COMPANY_QUESTIONS(existingIds: Set<string>): Question[] {
  return Object.entries(TAGGED)
    .filter(([slug]) => !existingIds.has(`lc-${slug}`))
    .map(([slug, q], i): Question => {
      const sql = q.topics.includes('Database')
      return {
        id: `lc-${slug}`,
        track: sql ? 'sql' : 'dsa',
        title: q.title,
        url: `https://leetcode.com/problems/${slug}/`,
        source: 'leetcode',
        difficulty: q.difficulty as Difficulty,
        level: q.difficulty === 'hard' ? 'staff' : 'senior',
        lists: ['company'],
        tags: q.topics.map((t) => t.toLowerCase().replace(/\s+/g, '-')),
        order: 5000 + i,
        set: sql ? 'sql-company' : 'dsa-company',
        companies: q.companies,
      }
    })
}

/** How strongly a question matches the chosen companies (highest frequency among them). */
export function companyScore(q: Question, companies: string[]) {
  if (!q.companies || !companies.length) return 0
  let best = 0
  for (const c of companies) best = Math.max(best, q.companies[c] ?? 0)
  return best
}
