import { describe, expect, it, beforeEach } from 'vitest'
import { SEED_QUESTIONS } from '../data'
import { DSA_QUESTIONS } from '../data/dsa'
import { GFE_QUESTIONS } from '../data/greatfrontend'
import { applyReview, previewIntervals } from '../srs/scheduler'
import { buildToday, rotate } from '../lib/queue'
import { backupDue, exportBackup, importBackup, parseBackup } from '../lib/backup'
import { GrindDB, getSettings, saveSettings } from '../db/db'
import { streak, upcomingLoad } from '../lib/stats'
import { DEFAULT_SETTINGS, type CardRecord, type Question, type Settings, type Track } from '../types'
import { SETS, defaultSets, planOf } from '../data/sets'
import { addDays, dayKey, startOfDay } from '../lib/dates'

const settings: Settings = { ...DEFAULT_SETTINGS, onboarded: true }
const NOW = new Date('2026-12-02T10:00:00')

describe('seed data', () => {
  it('has unique ids', () => {
    const ids = SEED_QUESTIONS.map((q) => q.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
  it('has exactly 75 Blind 75 questions', () => {
    expect(DSA_QUESTIONS.filter((q) => q.lists.includes('blind75'))).toHaveLength(75)
  })
  it('has 150 NeetCode 150 questions', () => {
    expect(DSA_QUESTIONS.filter((q) => q.lists.includes('neetcode150'))).toHaveLength(150)
  })
  it('includes every GFE 75 entry it lists', () => {
    // 75 in the plan; the site occasionally lists 73-75 depending on availability.
    expect(GFE_QUESTIONS.filter((q) => q.lists.includes('gfe75')).length).toBeGreaterThanOrEqual(73)
  })
  it('every question has a link or a prompt, and https links', () => {
    for (const q of SEED_QUESTIONS) {
      expect(q.url || q.prompt, q.id).toBeTruthy()
      if (q.url) expect(q.url.startsWith('https://'), q.id).toBe(true)
    }
  })
  it('every track has junior-level content', () => {
    const tracks = new Set(SEED_QUESTIONS.filter((q) => q.level === 'junior').map((q) => q.track))
    expect(tracks.size).toBe(8)
  })
})

describe('scheduler', () => {
  it('never schedules sooner than tomorrow and respects the max interval', async () => {
    const p = await previewIntervals(undefined, settings, NOW)
    expect(p[1]).toBeGreaterThanOrEqual(1)
    expect(p[1]).toBeLessThanOrEqual(p[2])
    expect(p[2]).toBeLessThanOrEqual(p[3])
    expect(p[3]).toBeLessThanOrEqual(p[4])
    expect(p[4]).toBeLessThanOrEqual(settings.maxIntervalDays)
  })

  it('grows intervals with repeated Good ratings and shrinks on Again', async () => {
    let card: CardRecord | undefined
    let now = NOW
    const gaps: number[] = []
    for (let i = 0; i < 3; i++) {
      const r = await applyReview(card, { questionId: 'q', grade: 3 }, settings, now)
      card = r.card
      gaps.push(Math.round((card.due.getTime() - startOfDay(now).getTime()) / 864e5))
      now = new Date(card.due.getTime() + 10 * 3600e3)
    }
    expect(gaps[1]).toBeGreaterThan(gaps[0])
    expect(card!.reviews).toBe(3)
    const again = await applyReview(card, { questionId: 'q', grade: 1 }, settings, now)
    const gap = Math.round((again.card.due.getTime() - startOfDay(now).getTime()) / 864e5)
    expect(gap).toBeLessThan(gaps[2])
    expect(again.card.due.getHours()).toBe(0) // snapped to local midnight
  })

  it('caps the grade at Hard when the solution was used', async () => {
    const r = await applyReview(undefined, { questionId: 'q', grade: 4, usedSolution: true }, settings, NOW)
    expect(r.review.rating).toBe(2)
  })

  it('round-trips a card through JSON (backup) and keeps scheduling', async () => {
    const r = await applyReview(undefined, { questionId: 'q', grade: 3 }, settings, NOW)
    const backup = parseBackup(
      JSON.parse(JSON.stringify({ app: 'grind', schemaVersion: 1, exportedAt: '', settings: {}, cards: [r.card], reviews: [r.review] })),
    )
    const revived = backup.cards[0] as unknown as CardRecord
    expect(revived.fsrs.dueAt).toBeInstanceOf(Date)
    const next = await applyReview(revived, { questionId: 'q', grade: 3 }, settings, addDays(r.card.due, 0))
    expect(next.card.reviews).toBe(2)
  })
})

const SET_FOR: Partial<Record<Track, string>> = { dsa: 'dsa-blind75', sql: 'sql-50', 'system-design': 'hld-starter' }
const q = (id: string, track: Track, order: number, extra: Partial<Question> = {}): Question => ({
  id, track, order, title: id, url: 'https://x', source: 'leetcode', level: 'junior', lists: [], tags: [], set: SET_FOR[track], ...extra,
})

describe('daily queue', () => {
  const qs = [q('d1', 'dsa', 0), q('d2', 'dsa', 1), q('d3', 'dsa', 2), q('s1', 'sql', 0), q('h1', 'system-design', 0), q('st', 'dsa', 3, { level: 'staff', set: 'dsa-hards' }), q('p', 'sql', 1, { premium: true })]

  // NOW is Wednesday 2 Dec 2026 (third day of a Monday-start week).
  const wk = (weekly: Settings['weekly']): Settings => ({ ...settings, createdAt: '2026-01-01T00:00:00Z', weekly })
  const ZERO = { dsa: 0, frontend: 0, javascript: 0, backend: 0, ai: 0, sql: 0, 'system-design': 0, lld: 0 }

  it('spreads each track’s weekly target across the week', () => {
    // 7/week = 1 a day; by Wednesday 3 are owed, capped at 2 for one day.
    expect(buildToday(qs, [], wk({ ...ZERO, dsa: 7 }), NOW).fresh.map((x) => x.track)).toEqual(['dsa', 'dsa'])
    // 1/week lands on Sunday, but a day is never left empty while the week has work: it's brought forward...
    expect(buildToday(qs, [], wk({ ...ZERO, 'system-design': 1 }), NOW).fresh.map((x) => x.id)).toEqual(['h1'])
    // ...and once it's done, Sunday has nothing extra.
    const done = { questionId: 'h1', due: addDays(NOW, 20), introducedAt: NOW, lastReviewedAt: NOW, reviews: 1, notes: '', fsrs: {} as never }
    expect(buildToday(qs, [done], wk({ ...ZERO, 'system-design': 1 }), new Date('2026-12-06T10:00:00')).fresh).toHaveLength(0)
  })

  it('mixes tracks and skips tracks set to zero', () => {
    const t = buildToday(qs, [], wk({ ...ZERO, dsa: 7, sql: 7 }), NOW)
    expect(t.fresh.map((x) => x.track)).toEqual(['dsa', 'sql', 'dsa', 'sql'].slice(0, t.fresh.length))
    expect(t.fresh.some((x) => x.track === 'system-design')).toBe(false)
  })

  it('counts the first week from the day you joined', () => {
    const joinedToday = { ...wk({ ...ZERO, dsa: 7 }), createdAt: NOW.toISOString() }
    expect(buildToday(qs, [], joinedToday, NOW).fresh).toHaveLength(1)
  })

  it('does not count questions marked as known toward the week', async () => {
    const known = { ...(await applyReview(undefined, { questionId: 'd1', grade: 4 }, settings, addDays(NOW, -1))).card, known: true }
    const t = buildToday(qs, [known], wk({ ...ZERO, dsa: 7 }), NOW)
    expect(t.fresh.map((x) => x.id)).toEqual(['d2', 'd3'])
  })

  it('fills from remaining tracks when one runs out', () => {
    const byTrack = new Map<Track, Question[]>([['dsa', [qs[0], qs[1], qs[2]]], ['sql', [qs[3]]]])
    expect(rotate(byTrack, ['dsa', 'sql'], 4, 0).map((x) => x.id)).toEqual(['d1', 's1', 'd2', 'd3'])
  })

  it('respects selected sets, premium and hidden filters', () => {
    const t = buildToday(qs, [], { ...wk({ ...ZERO, dsa: 21, sql: 21 }), level: 'junior', hidePremium: true, hiddenIds: ['d2'] }, NOW)
    const ids = t.fresh.map((x) => x.id)
    expect(ids).not.toContain('st')
    expect(ids).not.toContain('p')
    expect(ids).not.toContain('d2')
  })

  it("keeps today's remaining picks stable after starting one", async () => {
    const s = wk({ ...ZERO, dsa: 7, sql: 7 })
    const before = buildToday(qs, [], s, NOW).fresh.map((x) => x.id)
    const started = (await applyReview(undefined, { questionId: before[0], grade: 3 }, settings, NOW)).card
    const after = buildToday(qs, [started], s, NOW).fresh.map((x) => x.id)
    expect(after).toEqual(before.slice(1))
  })

  it('counts new questions started today against the limit and lists due reviews', async () => {
    const started = (await applyReview(undefined, { questionId: 'd1', grade: 3 }, settings, NOW)).card
    const old = { ...(await applyReview(undefined, { questionId: 's1', grade: 3 }, settings, addDays(NOW, -10))).card, due: startOfDay(NOW) }
    const t = buildToday(qs, [started, old], wk({ ...ZERO, dsa: 7 }), NOW)
    expect(t.newDoneToday).toBe(1)
    expect(t.fresh).toHaveLength(1)
    expect(t.due.map((x) => x.question.id)).toEqual(['s1'])
  })
})

describe('backup', () => {
  let db: GrindDB
  beforeEach(async () => {
    db = new GrindDB(`test-${Math.random()}`)
    await db.open()
  })

  it('exports, wipes, and restores (replace)', async () => {
    await saveSettings({ onboarded: true, level: 'staff' }, db)
    const r = await applyReview(undefined, { questionId: 'lc-two-sum', grade: 3, note: 'hash map' }, settings, NOW)
    await db.cards.put({ ...r.card, notes: 'store complement' })
    await db.reviews.add(r.review)
    const json = JSON.parse(JSON.stringify(await exportBackup(db)))

    const fresh = new GrindDB(`test-${Math.random()}`)
    await importBackup(parseBackup(json), 'replace', fresh)
    const cards = await fresh.cards.toArray()
    expect(cards).toHaveLength(1)
    expect(cards[0].notes).toBe('store complement')
    expect(cards[0].due).toBeInstanceOf(Date)
    expect(await fresh.reviews.count()).toBe(1)
    expect((await getSettings(fresh)).level).toBe('staff')
  })

  it('merge keeps the newer card and dedupes reviews', async () => {
    const a = await applyReview(undefined, { questionId: 'x', grade: 3 }, settings, NOW)
    await db.cards.put(a.card)
    await db.reviews.add(a.review)
    const later = await applyReview(a.card, { questionId: 'x', grade: 1 }, settings, addDays(NOW, 5))
    const backup = parseBackup(JSON.parse(JSON.stringify({ app: 'grind', schemaVersion: 1, exportedAt: '', settings: {}, cards: [later.card], reviews: [a.review, later.review] })))
    await importBackup(backup, 'merge', db)
    expect((await db.cards.get('x'))!.reviews).toBe(2)
    expect(await db.reviews.count()).toBe(2)
  })

  it('rejects files that are not grind backups', () => {
    expect(() => parseBackup({ hello: 'world' })).toThrow()
  })

  it('reminds only after the interval and only with progress', () => {
    const s = { ...settings, createdAt: NOW.toISOString(), lastBackupAt: null, backupIntervalDays: 3 }
    expect(backupDue(s, false, addDays(NOW, 10))).toBe(false)
    expect(backupDue(s, true, addDays(NOW, 2))).toBe(false)
    expect(backupDue(s, true, addDays(NOW, 3))).toBe(true)
    expect(backupDue({ ...s, backupSnoozedUntil: addDays(NOW, 5).toISOString() }, true, addDays(NOW, 4))).toBe(false)
  })
})

describe('stats', () => {
  it('computes streaks ending today or yesterday', () => {
    const m = new Map([dayKey(addDays(NOW, -1)), dayKey(addDays(NOW, -2)), dayKey(addDays(NOW, -4))].map((k) => [k, 1]))
    expect(streak(m, NOW)).toBe(2)
    m.set(dayKey(NOW), 1)
    expect(streak(m, NOW)).toBe(3)
  })
  it('puts overdue cards on today in the upcoming load', async () => {
    const c = { ...(await applyReview(undefined, { questionId: 'a', grade: 3 }, settings, addDays(NOW, -20))).card, due: addDays(startOfDay(NOW), -3) }
    expect(upcomingLoad([c], new Set(), 14, NOW)[0].count).toBe(1)
  })
})

describe('question sets', () => {
  it('puts every seeded question in a known set, and every set has questions', () => {
    const ids = new Set(SETS.map((x) => x.id))
    for (const qq of SEED_QUESTIONS) expect(ids.has(qq.set!), qq.id).toBe(true)
    for (const set of SETS) expect(SEED_QUESTIONS.some((qq) => qq.set === set.id), set.id).toBe(true)
  })
  it('senior and staff differ only in LeetCode sets', () => {
    const senior = new Set(defaultSets('senior'))
    const staff = new Set(defaultSets('staff'))
    const diff = [...staff].filter((x) => !senior.has(x)).concat([...senior].filter((x) => !staff.has(x)))
    expect(diff.length).toBeGreaterThan(0)
    for (const id of diff) expect(id.startsWith('dsa-'), id).toBe(true)
  })
  it('juniors get every track, including backend', () => {
    expect(planOf({ ...settings, level: 'junior', sets: null }).tracks).toEqual(['dsa', 'frontend', 'javascript', 'backend', 'ai', 'sql', 'system-design', 'lld'])
  })
  it('custom picks override the level defaults', () => {
    const p = planOf({ ...settings, level: 'senior', sets: ['fe-core'] })
    expect(p.tracks).toEqual(['frontend'])
    expect(p.has(SEED_QUESTIONS.find((x) => x.set === 'dsa-blind75')!)).toBe(false)
  })
})

describe('week projection', () => {
  it('a full week from Monday introduces exactly the weekly targets, with no repeats', async () => {
    const { projectWeek } = await import('../lib/queue')
    const { weeklyOf, weeklyTotal } = await import('../lib/weekly')
    const s = { ...settings, sets: null, weekly: null, createdAt: '2026-01-01T00:00:00Z' }
    const monday = new Date('2026-11-30T09:00:00')
    const week = projectWeek(SEED_QUESTIONS, [], s, monday)
    expect(week).toHaveLength(7)
    const ids = week.flatMap((d) => d.fresh.map((x) => x.id))
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.length).toBe(weeklyTotal(weeklyOf(s, planOf(s).tracks)))
    // No day gets two system design questions.
    for (const d of week) expect(d.fresh.filter((x) => x.track === 'system-design').length).toBeLessThanOrEqual(1)
  })
  it('includes real reviews on the day they fall due', async () => {
    const { projectWeek } = await import('../lib/queue')
    const r = await applyReview(undefined, { questionId: 'lc-two-sum', grade: 3 }, settings, NOW)
    const week = projectWeek(SEED_QUESTIONS, [r.card], { ...settings, sets: null }, NOW)
    const day = week.find((d) => d.due.some((x) => x.question.id === 'lc-two-sum'))
    expect(day && dayKey(day.date)).toBe(dayKey(r.card.due))
  })
})

describe('timer', () => {
  it('formats clocks and sums paused runs', async () => {
    const { formatClock, elapsedMs } = await import('../lib/timer')
    expect(formatClock(0)).toBe('0:00')
    expect(formatClock(65)).toBe('1:05')
    expect(formatClock(3725)).toBe('1:02:05')
    expect(elapsedMs({ accumulatedMs: 60_000, startedAt: 1000 }, 31_000)).toBe(90_000)
    expect(elapsedMs({ accumulatedMs: 60_000, startedAt: null }, 31_000)).toBe(60_000)
  })
})

describe('target companies', () => {
  it('has companies with enough questions and valid logos or colours', async () => {
    const { COMPANIES } = await import('../data/companies')
    expect(COMPANIES.length).toBeGreaterThan(30)
    for (const c of COMPANIES) {
      expect(c.count, c.name).toBeGreaterThanOrEqual(10)
      expect(Boolean(c.logo || c.color), c.name).toBe(true)
    }
  })
  it('puts a target company’s most-asked questions first, even outside chosen sets', async () => {
    const { eligibleNew } = await import('../lib/queue')
    const s = { ...settings, sets: ['fe-core'], companies: ['google'] }
    const first = eligibleNew(SEED_QUESTIONS, new Map(), s).slice(0, 10)
    for (const q of first) expect(q.companies?.google, q.id).toBeGreaterThan(0)
    const freqs = first.map((q) => q.companies!.google)
    expect([...freqs].sort((a, b) => b - a)).toEqual(freqs)
  })
  it('AI coding track exists for every level', () => {
    for (const level of ['junior', 'senior', 'staff'] as const) expect(planOf({ ...settings, level, sets: null }).tracks).toContain('ai')
  })
})

describe('weekly spread', () => {
  it('staggers tracks so no day gets more than its fair share', async () => {
    const { WEEKLY_DEFAULTS, dueByDay, TRACK_PHASE } = await import('../lib/weekly')
    for (const level of ['junior', 'senior', 'staff'] as const) {
      const w = WEEKLY_DEFAULTS[level]
      const perDay = Array.from({ length: 7 }, (_, d) =>
        (Object.keys(w) as (keyof typeof w)[]).reduce((sum, t) => sum + dueByDay(w[t], d, TRACK_PHASE[t]) - (d ? dueByDay(w[t], d - 1, TRACK_PHASE[t]) : 0), 0),
      )
      const total = Object.values(w).reduce((a, b) => a + b, 0)
      expect(perDay.reduce((a, b) => a + b, 0), level).toBe(total)
      expect(Math.max(...perDay), `${level}: ${perDay}`).toBeLessThanOrEqual(Math.ceil(total / 7) + 1)
    }
  })
})

describe('search and week targets', () => {
  it('ranks title matches first and finds questions by company', async () => {
    const { searchQuestions } = await import('../lib/search')
    const { withCompanies } = await import('../data/companies')
    const qs = withCompanies(SEED_QUESTIONS)
    expect(searchQuestions(qs, 'two sum').results[0].title).toBe('Two Sum')
    expect(searchQuestions(qs, 'google').total).toBeGreaterThan(10)
    expect(searchQuestions(qs, 'fdsalkjf').total).toBe(0)
    expect(searchQuestions(qs, '   ').results).toHaveLength(0)
  })
  it('counts the first week from the day you joined', async () => {
    const { thisWeekTargets, weeklyTotal, WEEKLY_DEFAULTS } = await import('../lib/weekly')
    const thu = new Date('2026-12-03T10:00:00')
    const full = weeklyTotal(thisWeekTargets(WEEKLY_DEFAULTS.senior, { createdAt: '2026-01-01T00:00:00Z' }, thu))
    const joinedThu = weeklyTotal(thisWeekTargets(WEEKLY_DEFAULTS.senior, { createdAt: thu.toISOString() }, thu))
    expect(full).toBe(weeklyTotal(WEEKLY_DEFAULTS.senior))
    expect(joinedThu).toBeLessThan(full)
    expect(joinedThu).toBeGreaterThan(0)
  })
})

describe('goal, plan timeline and skipping', () => {
  const base: Settings = { ...settings, createdAt: '2026-01-01T00:00:00Z', weekly: null, sets: ['dsa-blind75', 'dsa-neetcode', 'sql-50'] }

  it('works out the pace from time a day, and pauses tracks when time is short', async () => {
    const { paceFor, weeklyMinutes, weeklyTotal, REVIEW_SHARE } = await import('../lib/weekly')
    const all: Track[] = ['dsa', 'frontend', 'javascript', 'backend', 'ai', 'sql', 'system-design', 'lld']
    for (const m of [30, 60, 120, 180]) {
      const w = paceFor('senior', all, m)
      expect(weeklyMinutes(w)).toBeLessThanOrEqual(m * 7 * (1 - REVIEW_SHARE))
    }
    expect(weeklyTotal(paceFor('senior', all, 120))).toBeGreaterThan(weeklyTotal(paceFor('senior', all, 60)))
    expect(paceFor('senior', all, 30).dsa).toBeGreaterThan(0)
    expect(Object.values(paceFor('senior', all, 30)).filter((n) => n === 0).length).toBeGreaterThan(0)
  })

  it('gives one bar per track with its sets inside, starting today', async () => {
    const { buildPlan } = await import('../lib/timeline')
    const lanes = buildPlan(SEED_QUESTIONS, new Map(), base, NOW)
    const dsa = lanes.find((l) => l.track === 'dsa')!
    expect(dsa.segments.map((s) => s.id)).toEqual(['dsa-blind75', 'dsa-neetcode'])
    expect(dayKey(dsa.opens)).toBe(dayKey(NOW))
    expect(dsa.segments[1].start.getTime()).toBe(dsa.segments[0].end.getTime())
    expect(dsa.end.getTime()).toBe(dsa.segments[1].end.getTime())
  })

  it('moves a whole track, and ignores older per-set moves', async () => {
    const { buildPlan } = await import('../lib/timeline')
    const later = dayKey(addDays(NOW, 14))
    const moved = { ...base, schedule: { dsa: { start: later }, 'dsa-blind75': { start: dayKey(addDays(NOW, 60)) } } }
    const dsa = buildPlan(SEED_QUESTIONS, new Map(), moved, NOW).find((l) => l.track === 'dsa')!
    expect(dayKey(dsa.opens)).toBe(later)
    expect(dsa.pinned).toBe(true)
    expect(dayKey(dsa.segments[0].start)).toBe(later)
    expect(dsa.segments[1].start.getTime()).toBe(dsa.segments[0].end.getTime())
  })

  it('gives nothing new from a track parked for later, and works through sets in order', () => {
    const fresh = buildToday(SEED_QUESTIONS, [], base, NOW).fresh
    expect(fresh.filter((q) => q.track === 'dsa').length).toBeGreaterThan(0)
    expect(fresh.filter((q) => q.track === 'dsa').every((q) => q.set === 'dsa-blind75')).toBe(true)
    const parked = { ...base, schedule: { dsa: { start: dayKey(addDays(NOW, 30)) } } }
    const after = buildToday(SEED_QUESTIONS, [], parked, NOW).fresh
    expect(after.some((q) => q.track === 'dsa')).toBe(false)
    expect(after.length).toBeGreaterThan(0)
  })

  it('skipping a question brings the next one in', () => {
    const first = buildToday(SEED_QUESTIONS, [], base, NOW).fresh
    const skipped = first[0]
    const s2 = { ...base, snoozed: { [skipped.id]: dayKey(addDays(NOW, 1)) } }
    const today2 = buildToday(SEED_QUESTIONS, [], s2, NOW).fresh
    expect(today2.map((q) => q.id)).not.toContain(skipped.id)
    expect(today2.length).toBe(first.length)
    const tomorrow = buildToday(SEED_QUESTIONS, [], s2, addDays(NOW, 1)).fresh
    expect(tomorrow.map((q) => q.id)).toContain(skipped.id)
  })

  it('starts each list with easy and medium questions, hard ones later', async () => {
    const { eligibleNew } = await import('../lib/queue')
    const dsa = eligibleNew(SEED_QUESTIONS, new Map(), base, NOW).filter((q) => q.track === 'dsa')
    const b75 = dsa.filter((q) => q.set === 'dsa-blind75')
    const firstHard = b75.findIndex((q) => q.difficulty === 'hard')
    expect(firstHard).toBeGreaterThan(0)
    expect(b75.slice(firstHard).every((q) => q.difficulty === 'hard')).toBe(true)
    // Blind 75 still comes before NeetCode 150, hards included.
    expect(dsa.findIndex((q) => q.set === 'dsa-neetcode')).toBeGreaterThan(dsa.lastIndexOf(b75[b75.length - 1]))
  })

  it('puts target-company questions first, whatever set they are in', async () => {
    const { eligibleNew } = await import('../lib/queue')
    const { companyScore } = await import('../data/companies')
    const s = { ...base, companies: ['google'] }
    const dsa = eligibleNew(SEED_QUESTIONS, new Map(), s, NOW).filter((q) => q.track === 'dsa')
    const asked = dsa.filter((q) => companyScore(q, ['google']) > 0).length
    expect(asked).toBeGreaterThan(0)
    expect(dsa.slice(0, asked).every((q) => companyScore(q, ['google']) > 0)).toBe(true)
    expect(dsa[0].difficulty).not.toBe('hard')
  })

  it('never leaves a day empty while the week still has questions left', () => {
    // Joined on a Thursday with 5 DSA a week: the evenly spread days skip Thursday.
    const thu = new Date('2026-12-03T18:00:00')
    const s = { ...base, createdAt: thu.toISOString(), weekly: { dsa: 5, sql: 0 } as Settings['weekly'] }
    const fresh = buildToday(SEED_QUESTIONS, [], s, thu).fresh
    expect(fresh.length).toBe(1)
    // Once it's done, nothing more is pulled in today.
    const card = { questionId: fresh[0].id, due: addDays(thu, 3), introducedAt: thu, lastReviewedAt: thu, reviews: 1, notes: '', fsrs: {} as never }
    expect(buildToday(SEED_QUESTIONS, [card], s, thu).fresh.length).toBe(0)
  })

  it('a new question rated Easy does not use up the day', () => {
    const first = buildToday(SEED_QUESTIONS, [], base, NOW).fresh
    const q = first[0]
    const card = { questionId: q.id, due: addDays(NOW, 5), introducedAt: NOW, lastReviewedAt: NOW, reviews: 1, notes: '', fsrs: {} as never }
    const normal = buildToday(SEED_QUESTIONS, [card], base, NOW).fresh
    expect(normal.length).toBe(first.length - 1)
    const easy = buildToday(SEED_QUESTIONS, [{ ...card, breezed: true }], base, NOW).fresh
    expect(easy.length).toBe(first.length)
    expect(easy.map((x) => x.id)).not.toContain(q.id)
  })
})

describe('roadmap topics', () => {
  it('puts every question in a topic that exists for its track', async () => {
    const { topicOf, topicsFor } = await import('../lib/topics')
    const { COMPANY_QUESTIONS } = await import('../data/companies')
    const all = [...SEED_QUESTIONS, ...COMPANY_QUESTIONS(new Set(SEED_QUESTIONS.map((q) => q.id)))]
    for (const q of all) expect(topicsFor(q.track).map((t) => t.id), `${q.id} → ${topicOf(q)}`).toContain(topicOf(q))
  })
  it('keeps curated DSA patterns as their own topics', async () => {
    const { topicOf } = await import('../lib/topics')
    const twoSum = SEED_QUESTIONS.find((q) => q.title === 'Two Sum')!
    expect(topicOf(twoSum)).toBe('arrays-hashing')
    expect(SEED_QUESTIONS.filter((q) => q.track === 'dsa' && topicOf(q) === 'trees').length).toBeGreaterThan(10)
  })
})
