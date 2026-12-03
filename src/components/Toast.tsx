import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'

interface ToastItem {
  id: number
  title: string
  body?: string
  action?: { label: string; onClick: () => void }
  closing?: boolean
}

let listeners: ((t: ToastItem[]) => void)[] = []
let items: ToastItem[] = []
let nextId = 1

function emit() {
  for (const l of listeners) l(items)
}

/** Show a short confirmation at the bottom of the screen. */
export function toast(title: string, body?: string, action?: { label: string; onClick: () => void }) {
  const id = nextId++
  items = [...items.slice(-2), { id, title, body, action }]
  emit()
  setTimeout(() => {
    items = items.map((t) => (t.id === id ? { ...t, closing: true } : t))
    emit()
    setTimeout(() => {
      items = items.filter((t) => t.id !== id)
      emit()
    }, 200)
  }, action ? 5000 : 2600)
}

export function Toaster() {
  const [list, setList] = useState<ToastItem[]>(items)
  useEffect(() => {
    listeners.push(setList)
    return () => {
      listeners = listeners.filter((l) => l !== setList)
    }
  }, [])
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
      {list.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-ink py-3 pl-3 pr-5 text-white shadow-xl"
          style={{ animation: t.closing ? 'toast-out 200ms ease-in both' : 'toast-in 320ms var(--ease-snappy) both' }}
        >
          <span className="flex size-8 items-center justify-center rounded-xl bg-lime text-ink">
            <Check className="size-4" />
          </span>
          <span>
            <span className="block text-sm font-semibold">{t.title}</span>
            {t.body && <span className="block text-xs text-white/65">{t.body}</span>}
          </span>
          {t.action && (
            <button
              className="press ml-2 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-semibold hover:bg-white/20"
              onClick={() => {
                t.action!.onClick()
                items = items.filter((x) => x.id !== t.id)
                emit()
              }}
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
