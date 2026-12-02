import { useCallback, useEffect, useState } from 'react'

/**
 * A per-question stopwatch that survives closing the review window or reloading the page.
 * Time is computed from timestamps, so it stays accurate while the tab is in the background.
 */
export interface TimerState {
  /** Milliseconds banked from earlier runs. */
  accumulatedMs: number
  /** When the current run started, or null while paused. */
  startedAt: number | null
}

const KEY = (id: string) => `grind:timer:${id}`
const EMPTY: TimerState = { accumulatedMs: 0, startedAt: null }

export function readTimer(id: string): TimerState {
  try {
    const raw = localStorage.getItem(KEY(id))
    return raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY
  } catch {
    return EMPTY
  }
}

function writeTimer(id: string, s: TimerState) {
  if (!s.startedAt && !s.accumulatedMs) localStorage.removeItem(KEY(id))
  else localStorage.setItem(KEY(id), JSON.stringify(s))
  window.dispatchEvent(new CustomEvent('grind:timer', { detail: id }))
}

export const clearTimer = (id: string) => writeTimer(id, EMPTY)

export const elapsedMs = (s: TimerState, now = Date.now()) => s.accumulatedMs + (s.startedAt ? now - s.startedAt : 0)

/** True if a timer has time on it or is running (used to badge questions in progress). */
export const hasTimer = (id: string) => {
  const s = readTimer(id)
  return s.startedAt != null || s.accumulatedMs > 0
}

export function useQuestionTimer(id: string) {
  const [state, setState] = useState<TimerState>(() => readTimer(id))
  const [now, setNow] = useState(() => Date.now())

  // Keep in sync if another view changes this timer.
  useEffect(() => {
    const sync = () => setState(readTimer(id))
    window.addEventListener('grind:timer', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('grind:timer', sync)
      window.removeEventListener('storage', sync)
    }
  }, [id])

  // Tick once a second while running.
  useEffect(() => {
    if (!state.startedAt) return
    setNow(Date.now())
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [state.startedAt])

  const update = useCallback(
    (next: TimerState) => {
      setState(next)
      writeTimer(id, next)
    },
    [id],
  )

  const start = useCallback(() => {
    const s = readTimer(id)
    if (!s.startedAt) update({ ...s, startedAt: Date.now() })
  }, [id, update])

  const pause = useCallback(() => {
    const s = readTimer(id)
    if (s.startedAt) update({ accumulatedMs: elapsedMs(s), startedAt: null })
  }, [id, update])

  const reset = useCallback(() => update(EMPTY), [update])

  return {
    running: state.startedAt != null,
    elapsedSec: Math.floor(elapsedMs(state, state.startedAt ? now : Date.now()) / 1000),
    start,
    pause,
    toggle: () => (state.startedAt ? pause() : start()),
    reset,
  }
}

export function formatClock(totalSec: number) {
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  const mm = h ? String(m).padStart(2, '0') : String(m)
  return `${h ? `${h}:` : ''}${mm}:${String(s).padStart(2, '0')}`
}

export interface ActiveTimer {
  id: string
  state: TimerState
}

/** Every question with time on its timer, running ones first, newest first. */
export function activeTimers(): ActiveTimer[] {
  const out: ActiveTimer[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (!k?.startsWith('grind:timer:')) continue
    const id = k.slice('grind:timer:'.length)
    const state = readTimer(id)
    if (state.startedAt || state.accumulatedMs) out.push({ id, state })
  }
  return out.sort((a, b) => (b.state.startedAt ?? 0) - (a.state.startedAt ?? 0))
}

/** Live list of active timers; ticks every second while one is running. */
export function useActiveTimers() {
  const [list, setList] = useState<ActiveTimer[]>(() => activeTimers())
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const sync = () => setList(activeTimers())
    window.addEventListener('grind:timer', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('grind:timer', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])
  const anyRunning = list.some((t) => t.state.startedAt)
  useEffect(() => {
    if (!anyRunning) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [anyRunning])
  return list.map((t) => ({ ...t, running: t.state.startedAt != null, elapsedSec: Math.floor(elapsedMs(t.state, Math.max(now, Date.now())) / 1000) }))
}

/** Pause/resume any question's timer from outside the review window. */
export function toggleTimer(id: string) {
  const s = readTimer(id)
  if (s.startedAt) writeTimer(id, { accumulatedMs: elapsedMs(s), startedAt: null })
  else writeTimer(id, { ...s, startedAt: Date.now() })
}
