import type { Question } from '../types'
import { DSA_QUESTIONS } from './dsa'
import { GFE_QUESTIONS } from './greatfrontend'
import { SQL_QUESTIONS } from './sql'
import { LLD_QUESTIONS, SYSTEM_DESIGN_QUESTIONS } from './design'
import { BACKEND_QUESTIONS } from './backend'
import { AI_QUESTIONS } from './ai'
import { setOf } from './sets'
import { COMPANY_QUESTIONS, withCompanies } from './companies'

/** Bump when seed content changes (shown in Settings; progress is keyed by question id so it survives). */
export const SEED_VERSION = 3

const CURATED: Question[] = [
  ...DSA_QUESTIONS,
  ...GFE_QUESTIONS,
  ...BACKEND_QUESTIONS,
  ...AI_QUESTIONS,
  ...SQL_QUESTIONS,
  ...SYSTEM_DESIGN_QUESTIONS,
  ...LLD_QUESTIONS,
].map((q) => ({ ...q, set: setOf(q) }))

/** Curated bank (tagged with companies) plus company-only LeetCode questions. */
export const SEED_QUESTIONS: Question[] = [...withCompanies(CURATED), ...COMPANY_QUESTIONS(new Set(CURATED.map((q) => q.id)))]

export const LISTS: Record<string, string> = {
  blind75: 'Blind 75',
  neetcode150: 'NeetCode 150',
  'good-easies': 'Good Easies',
  'curated-mediums': 'Curated Mediums',
  'curated-hards': 'Curated Hards',
  gfe75: 'GFE 75',
  sql50: 'LeetCode SQL 50',
  datalemur: 'DataLemur',
  'hi-core-concepts': 'HI Core Concepts',
  'hi-breakdowns': 'HI Breakdowns',
  'hi-lld': 'HI Low-Level Design',
  'awesome-lld': 'Awesome LLD',
  'hi-tech': 'HI Key Technologies',
  'hi-patterns': 'HI Backend Patterns',
  'lc-concurrency': 'LeetCode Concurrency',
  codecrafters: 'CodeCrafters',
  company: 'Company lists',
  'hi-ai-coding': 'HI AI Coding',
}

export const SOURCE_LABELS: Record<string, string> = {
  leetcode: 'LeetCode',
  greatfrontend: 'GreatFrontEnd',
  hellointerview: 'Hello Interview',
  datalemur: 'DataLemur',
  github: 'GitHub',
  codecrafters: 'CodeCrafters',
  custom: 'Custom',
}
