import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { db, getSettings } from '../db/db'
import { SEED_QUESTIONS } from '../data'
import type { CardRecord, Question, ReviewRecord, Settings } from '../types'

export interface AppData {
  loading: boolean
  settings: Settings
  questions: Question[]
  questionById: Map<string, Question>
  cards: CardRecord[]
  cardById: Map<string, CardRecord>
  reviews: ReviewRecord[]
}

export function useAppData(): AppData {
  const settings = useLiveQuery(() => getSettings(), [])
  const cards = useLiveQuery(() => db.cards.toArray(), [])
  const reviews = useLiveQuery(() => db.reviews.toArray(), [])
  const custom = useLiveQuery(() => db.customQuestions.toArray(), [])

  return useMemo(() => {
    const questions = [...SEED_QUESTIONS, ...(custom ?? [])]
    return {
      loading: !settings || !cards || !reviews || !custom,
      settings: settings!,
      questions,
      questionById: new Map(questions.map((q) => [q.id, q])),
      cards: cards ?? [],
      cardById: new Map((cards ?? []).map((c) => [c.questionId, c])),
      reviews: reviews ?? [],
    }
  }, [settings, cards, reviews, custom])
}
