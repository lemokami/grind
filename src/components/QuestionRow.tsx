import type { ReactNode } from 'react'
import type { CardRecord, Question } from '../types'
import { DifficultyPill, Pill, TrackBadge, cx, questionSubtitle, stagger } from './bits'
import { AskedAt } from './Companies'
import { SourceIcon } from './SourceIcon'

export function QuestionRow({
  question,
  card,
  onOpen,
  right,
  index,
  targets,
}: {
  index?: number
  /** Target companies, shown first in the logo row. */
  targets?: string[]
  question: Question
  card?: CardRecord
  onOpen: () => void
  right?: ReactNode
}) {
  return (
    <li className={cx('row flex flex-col gap-3 px-4 py-3.5 transition-colors duration-200 hover:bg-[#eef0f8] sm:flex-row sm:items-center sm:px-5', index != null && index < 14 && 'enter')} style={index != null ? stagger(index) : undefined}>
      <button onClick={onOpen} className="flex min-w-0 flex-1 items-start gap-4 text-left sm:items-center">
        <TrackBadge track={question.track} />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 font-medium text-pretty transition-colors duration-150 hover:text-brand">{question.title}</span>
          <span className="mt-1 flex min-w-0 items-center gap-2">
            <DifficultyPill d={question.difficulty} />
            {question.premium && <Pill tone="violet">Premium</Pill>}
            <SourceIcon source={question.source} size={14} />
            <span className="min-w-0 truncate text-sm text-zinc-500">{questionSubtitle(question)}</span>
            <AskedAt q={question} targets={targets} />
          </span>
          {card?.notes && <span className="mt-0.5 block truncate text-xs text-zinc-500">Note: {card.notes}</span>}
        </span>
      </button>
      {right}
    </li>
  )
}
