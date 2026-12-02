import Dexie, { type EntityTable } from 'dexie'
import type { CardRecord, Question, ReviewRecord, Settings } from '../types'
import { DEFAULT_SETTINGS } from '../types'

interface KV {
  key: string
  value: unknown
}

export class GrindDB extends Dexie {
  cards!: EntityTable<CardRecord, 'questionId'>
  reviews!: EntityTable<ReviewRecord, 'id'>
  customQuestions!: EntityTable<Question, 'id'>
  kv!: EntityTable<KV, 'key'>

  constructor(name = 'grind') {
    super(name)
    this.version(1).stores({
      cards: 'questionId, due, introducedAt, lastReviewedAt',
      reviews: '++id, questionId, reviewedAt',
      customQuestions: 'id, track',
      kv: 'key',
    })
  }
}

export const db = new GrindDB()

const SETTINGS_KEY = 'settings'

export async function getSettings(database: GrindDB = db): Promise<Settings> {
  const row = await database.kv.get(SETTINGS_KEY)
  return { ...DEFAULT_SETTINGS, ...((row?.value as Partial<Settings>) ?? {}) }
}

export async function saveSettings(patch: Partial<Settings>, database: GrindDB = db): Promise<Settings> {
  return database.transaction('rw', database.kv, async () => {
    const next = { ...(await getSettings(database)), ...patch }
    await database.kv.put({ key: SETTINGS_KEY, value: next })
    return next
  })
}

/** Ask the browser not to evict our data under storage pressure. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true
    return (await navigator.storage?.persist?.()) ?? false
  } catch {
    return false
  }
}
