import type { Question, Track } from '../types'
import { SETS, SET_BY_ID } from '../data/sets'

export interface Topic {
  id: string
  label: string
}

/** DSA topics in the order people usually learn them (NeetCode roadmap order). */
const DSA_TOPICS: Topic[] = [
  { id: 'arrays-hashing', label: 'Arrays & hashing' },
  { id: 'two-pointers', label: 'Two pointers' },
  { id: 'sliding-window', label: 'Sliding window' },
  { id: 'stack', label: 'Stack' },
  { id: 'binary-search', label: 'Binary search' },
  { id: 'linked-list', label: 'Linked list' },
  { id: 'trees', label: 'Trees' },
  { id: 'tries', label: 'Tries' },
  { id: 'heap', label: 'Heap / priority queue' },
  { id: 'backtracking', label: 'Backtracking' },
  { id: 'graphs', label: 'Graphs' },
  { id: 'advanced-graphs', label: 'Advanced graphs' },
  { id: 'dp-1d', label: '1-D dynamic programming' },
  { id: 'dp-2d', label: '2-D dynamic programming' },
  { id: 'greedy', label: 'Greedy' },
  { id: 'intervals', label: 'Intervals' },
  { id: 'math-geometry', label: 'Math & geometry' },
  { id: 'bit-manipulation', label: 'Bit manipulation' },
  { id: 'design', label: 'Design problems' },
]
const DSA_IDS = new Set(DSA_TOPICS.map((t) => t.id))

/** Curated tags that fold into a bigger topic. */
const DSA_ALIASES: Record<string, string> = {
  'prefix-sum': 'arrays-hashing',
  simulation: 'arrays-hashing',
  'monotonic-queue': 'sliding-window',
  'divide-conquer': 'trees',
}

/** LeetCode topic tags (company questions), most specific first. */
const LC_RULES: [RegExp, string][] = [
  [/^trie$/, 'tries'],
  [/^(tree|binary-tree|binary-search-tree)$/, 'trees'],
  [/^(topological-sort|shortest-path|minimum-spanning-tree|eulerian-circuit|strongly-connected-component)$/, 'advanced-graphs'],
  [/^(graph|graph-theory|union-find|breadth-first-search|depth-first-search)$/, 'graphs'],
  [/heap/, 'heap'],
  [/^backtracking$/, 'backtracking'],
  [/^dynamic-programming$/, 'dp-1d'],
  [/^(linked-list|doubly-linked-list)$/, 'linked-list'],
  [/^binary-search$/, 'binary-search'],
  [/^sliding-window$/, 'sliding-window'],
  [/^(stack|monotonic-stack)$/, 'stack'],
  [/^two-pointers$/, 'two-pointers'],
  [/^greedy$/, 'greedy'],
  [/^bit-manipulation$/, 'bit-manipulation'],
  [/^(math|geometry)$/, 'math-geometry'],
  [/^design$/, 'design'],
]

const SQL_TOPICS: Topic[] = [
  { id: 'select', label: 'Select & filtering' },
  { id: 'joins', label: 'Joins' },
  { id: 'aggregation', label: 'Aggregation & group by' },
  { id: 'subqueries', label: 'Subqueries' },
  { id: 'strings', label: 'String functions' },
  { id: 'window-functions', label: 'Window functions' },
]
const SQL_ALIASES: Record<string, string> = { 'advanced-joins': 'joins', 'group-by': 'aggregation' }

function dsaTopic(q: Question): string {
  const first = q.tags[0]
  if (first && DSA_IDS.has(first)) return first
  if (first && DSA_ALIASES[first]) return DSA_ALIASES[first]
  for (const [re, id] of LC_RULES) if (q.tags.some((t) => re.test(t))) return id
  return 'arrays-hashing'
}

/**
 * The topic a question is grouped under on the roadmap. DSA and SQL group by pattern;
 * other tracks group by question set, which already reads as a learning path.
 */
export function topicOf(q: Question): string {
  if (q.track === 'dsa') return dsaTopic(q)
  if (q.track === 'sql') {
    const t = q.tags.find((x) => SQL_TOPICS.some((s) => s.id === x) || SQL_ALIASES[x])
    if (t) return SQL_ALIASES[t] ?? t
  }
  if (q.custom) return 'custom'
  return q.set ? `set:${q.set}` : 'custom'
}

/** Topics for a track, in learning order. */
export function topicsFor(track: Track): Topic[] {
  const sets = SETS.filter((s) => s.track === track).map((s) => ({ id: `set:${s.id}`, label: s.label }))
  const custom = { id: 'custom', label: 'Your own questions' }
  if (track === 'dsa') return [...DSA_TOPICS, custom]
  if (track === 'sql') return [...SQL_TOPICS, ...sets, custom]
  return [...sets, custom]
}

export const topicLabel = (track: Track, id: string) => topicsFor(track).find((t) => t.id === id)?.label ?? (id.startsWith('set:') ? (SET_BY_ID.get(id.slice(4))?.label ?? id) : id)

/** A one-line idea of each pattern, in our own words: what to reach for, not the answer. */
const BLURBS: Record<string, string> = {
  'arrays-hashing': 'Usually about remembering what you have seen: a hash map or set turns a nested loop into one pass.',
  'two-pointers': 'Usually solved by walking two indexes toward each other (or one behind the other) over sorted or ordered data.',
  'sliding-window': 'Keep a moving range over the input and grow or shrink it as you go, instead of re-checking every sub-range.',
  stack: 'Keep the things you have not resolved yet on a stack; a monotonic stack answers "next bigger/smaller" in one pass.',
  'binary-search': 'Halve the search space each step, either over a sorted array or over the range of possible answers.',
  'linked-list': 'Pointer handling: dummy heads, fast and slow pointers, and reversing in place.',
  trees: 'Think recursively: what should each node return to its parent? DFS for paths and heights, BFS for levels.',
  tries: 'A prefix tree: one node per character, so words that share a start share a path.',
  heap: 'A heap keeps the smallest (or largest) item ready, which suits "top k" and merging sorted streams.',
  backtracking: 'Build the answer one choice at a time, undo the choice, and try the next; prune paths that cannot work.',
  graphs: 'Model it as nodes and edges, then BFS, DFS or union-find over them. Watch for visited sets.',
  'advanced-graphs': 'Weighted or ordered graphs: Dijkstra, topological sort, minimum spanning trees.',
  'dp-1d': 'Write the answer for i in terms of smaller i, then fill a table (or two variables) from the bottom up.',
  'dp-2d': 'Two changing things (two strings, a grid, items and capacity) so the table has two dimensions.',
  greedy: 'Make the best local choice each step; the work is convincing yourself it never needs undoing.',
  intervals: 'Sort by start (or end), then merge or count overlaps in one sweep.',
  'math-geometry': 'Find the pattern or formula first; watch for overflow and edge cases like zero and negatives.',
  'bit-manipulation': 'Work on the bits directly: XOR to cancel pairs, masks and shifts to test or set bits.',
  design: 'Build a small data structure with given operations; pick structures that make each one fast.',
  select: 'Pick the right rows and columns with WHERE, ORDER BY and LIMIT.',
  joins: 'Combine tables on matching keys; know when you need LEFT JOIN to keep unmatched rows.',
  aggregation: 'GROUP BY with COUNT, SUM or AVG, and HAVING to filter the groups.',
  subqueries: 'Answer a smaller question first (a subquery or CTE), then use it in the main query.',
  strings: 'Clean or reshape text with string functions and pattern matching.',
  'window-functions': 'Rank, running totals and "previous row" with OVER (PARTITION BY … ORDER BY …).',
}

export const topicBlurb = (id: string) => BLURBS[id]
