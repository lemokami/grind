import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import type { AppData } from '../hooks/useAppData'
import { buildToday } from '../lib/queue'
import { streak, reviewsByDay } from '../lib/stats'
import { daysBetween, startOfDay } from '../lib/dates'
import { QuestionRow } from '../components/QuestionRow'
import { ReviewPanel } from '../components/ReviewPanel'
import { Empty, Pill } from '../components/bits'

export function Today({ data }: { data: AppData }) {
  const { questions, cards, settings, reviews, cardById, questionById } = data
  const [openId, setOpenId] = useState<string | null>(null)
  const queue = useMemo(() => buildToday(questions, cards, settings), [questions, cards, settings])
  const s = useMemo(() => streak(reviewsByDay(reviews)), [reviews])
  const open = openId ? questionById.get(openId) : undefined
  const done = queue.due.length === 0 && queue.fresh.length === 0
  const today = startOfDay(new Date())

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Today</h1>
          <p className="text-sm text-zinc-500">
            {queue.due.length} due · {queue.fresh.length} new · {queue.reviewedToday} done today
          </p>
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold tabular-nums">🔥 {s}</div>
          <div className="text-xs text-zinc-500">day streak</div>
        </div>
      </div>

      {done && (
        <Empty title="All done for today 🎉">
          Come back tomorrow. Want more? Pick something from <Link className="underline" to="/browse">Browse</Link>.
        </Empty>
      )}

      {queue.due.length > 0 && (
        <section>
          <h2 className="label mb-2">Reviews due ({queue.due.length})</h2>
          <ul className="card divide-y divide-zinc-200 dark:divide-zinc-800">
            {queue.due.map(({ question, card }) => {
              const overdue = daysBetween(card.due, today)
              return (
                <QuestionRow
                  key={question.id}
                  question={question}
                  card={card}
                  onOpen={() => setOpenId(question.id)}
                  right={
                    <div className="flex items-center gap-2">
                      {overdue > 0 && <Pill className="bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300">{overdue}d overdue</Pill>}
                      <button className="btn" onClick={() => setOpenId(question.id)}>
                        Review
                      </button>
                    </div>
                  }
                />
              )
            })}
          </ul>
        </section>
      )}

      {queue.fresh.length > 0 && (
        <section>
          <h2 className="label mb-2">
            New today ({queue.newDoneToday}/{settings.newPerDay} started)
          </h2>
          <ul className="card divide-y divide-zinc-200 dark:divide-zinc-800">
            {queue.fresh.map((q) => (
              <QuestionRow
                key={q.id}
                question={q}
                onOpen={() => setOpenId(q.id)}
                right={
                  <button className="btn btn-primary" onClick={() => setOpenId(q.id)}>
                    Start
                  </button>
                }
              />
            ))}
          </ul>
        </section>
      )}

      <p className="text-xs text-zinc-500">
        Tip: open a question, solve it on the source site, come back and rate it. Keys: <kbd>O</kbd> open, <kbd>1</kbd>–<kbd>4</kbd> rate, <kbd>Esc</kbd> close.
      </p>

      {open && <ReviewPanel question={open} card={cardById.get(open.id)} settings={settings} onClose={() => setOpenId(null)} />}
    </div>
  )
}
