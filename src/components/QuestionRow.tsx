import type { ReactNode } from 'react'
import type { CardRecord, Question } from '../types'
import { QuestionMeta } from './bits'

export function QuestionRow({
  question,
  card,
  onOpen,
  right,
}: {
  question: Question
  card?: CardRecord
  onOpen: () => void
  right?: ReactNode
}) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <button onClick={onOpen} className="min-w-0 flex-1 text-left">
        <div className="truncate font-medium hover:text-emerald-700 dark:hover:text-emerald-400">{question.title}</div>
        <div className="mt-1">
          <QuestionMeta q={question} />
        </div>
        {card?.notes && <div className="mt-1 truncate text-xs text-zinc-500">📝 {card.notes}</div>}
      </button>
      {right}
    </li>
  )
}
