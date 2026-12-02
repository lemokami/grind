import { useEffect, useState } from 'react'

/** Lets anything (top bar, notifications) open the review window for a question. */
let current: string | null = null
const listeners = new Set<(id: string | null) => void>()

export function openReview(id: string | null) {
  current = id
  for (const l of listeners) l(id)
}

export function useReviewHost() {
  const [id, setId] = useState<string | null>(current)
  useEffect(() => {
    listeners.add(setId)
    return () => void listeners.delete(setId)
  }, [])
  return id
}
