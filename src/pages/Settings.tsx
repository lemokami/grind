import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { AppData } from '../hooks/useAppData'
import { saveSettings, requestPersistentStorage } from '../db/db'
import { LEVELS } from '../types'
import { defaultSets, planOf, selectedSets, tracksFromSets } from '../data/sets'
import { SetPicker } from '../components/SetPicker'
import { WeeklyPicker } from '../components/WeeklyPicker'
import { paceFor, weeklyOf, weeklyTotal } from '../lib/weekly'
import { DAILY_OPTIONS, formatDaily } from '../lib/goal'
import { addDays, dayKey } from '../lib/dates'
import { Link, useLocation } from 'react-router'
import { toast } from '../components/Toast'
import { CompanyPicker } from '../components/Companies'
import { ContributeLinks, DesignCredit } from '../components/Credit'
import { Num } from '../components/Num'
import { downloadBackup, importBackup, parseBackup, type ImportMode } from '../lib/backup'
import { wipeEverything } from '../lib/actions'
import { SEED_VERSION } from '../data'
import { PageHeader, cx } from '../components/bits'

function Section({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="panel scroll-mt-32 p-6 sm:p-7">
      <h2 className="mb-4 text-[22px] font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  )
}

export function SettingsPage({ data }: { data: AppData }) {
  const { settings, cards, reviews, questions } = data
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [mode, setMode] = useState<ImportMode>('merge')
  const fileRef = useRef<HTMLInputElement>(null)

  const { hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [hash])

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(false))
  }, [])

  const currentSets = [...selectedSets(settings)]
  const saveSets = (next: string[]) => saveSettings({ sets: next, tracks: tracksFromSets(next) })
  const plan = planOf(settings)
  const planCount = questions.filter((q) => !q.custom && plan.has(q)).length

  const onFile = async (f: File) => {
    try {
      const backup = parseBackup(JSON.parse(await f.text()))
      if (mode === 'replace' && !confirm(`Replace ALL current progress with this backup (${backup.cards.length} questions, ${backup.reviews.length} reviews)? This cannot be undone.`)) return
      await importBackup(backup, mode)
      setMsg({ ok: true, text: `Imported ${backup.cards.length} questions and ${backup.reviews.length} reviews (${mode}).` })
    } catch (e) {
      setMsg({ ok: false, text: `Could not import: ${e instanceof Error ? e.message.slice(0, 300) : String(e)}` })
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div className="space-y-6">
      <section className="panel p-6 sm:p-7">
        <PageHeader title="Settings" sub="Everything is saved in this browser as you change it." />
        <label className="mt-6 block">
          <span className="label block">Your name (used in the greeting)</span>
          <input autoComplete="off" data-1p-ignore data-lpignore="true" data-form-type="other" className="input mt-1.5 w-full sm:w-80" defaultValue={settings.name} onBlur={(e) => saveSettings({ name: e.target.value.trim() })} placeholder="Your first name" />
        </label>
      </section>

      <Section title="Goal" id="goal">
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <span className="label">Interview date</span>
            <div className="mt-1.5 flex gap-2">
              <input
                type="date"
                className="input w-full"
                value={settings.interviewDate ?? ''}
                min={dayKey(addDays(new Date(), 1))}
                onChange={(e) => saveSettings({ interviewDate: e.target.value || null })}
                aria-label="Interview date"
              />
              <button className="btn" onClick={() => saveSettings({ interviewDate: null })} disabled={!settings.interviewDate}>
                No date
              </button>
            </div>
            <p className="mt-1.5 text-xs text-zinc-500">
              Shown on your <Link className="underline" to="/plan">Plan</Link> so you can see what fits before it.
            </p>
          </div>
          <div>
            <span className="label">Time a day</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {DAILY_OPTIONS.map((m) => (
                <button
                  key={m}
                  className={cx('btn', (settings.dailyMinutes ?? 60) === m && 'btn-primary')}
                  onClick={() => {
                    if (settings.weekly && !confirm('Replace your own per-track numbers with ones worked out from this time?')) return
                    saveSettings({ dailyMinutes: m, weekly: null })
                    toast(`${formatDaily(m)} a day`, `${weeklyTotal(paceFor(settings.level, plan.tracks, m))} new questions a week, plus reviews`)
                  }}
                >
                  {formatDaily(m)}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-zinc-500">About a third of it is kept for reviews.</p>
          </div>
        </div>
      </Section>

      <Section title="Your plan">
        <p className="label block">Level preset</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {LEVELS.map((l) => (
            <button
              key={l.id}
              onClick={() => {
                if ((settings.sets || settings.weekly) && settings.level !== l.id && !confirm(`Switch to ${l.label}? This resets your question sets and weekly plan to the ${l.label} recommendations.`)) return
                saveSettings({ level: l.id, sets: defaultSets(l.id), tracks: tracksFromSets(defaultSets(l.id)), weekly: null })
              }}
              className={cx('press rounded-2xl border p-4 text-left', settings.level === l.id ? 'border-ink bg-ink text-white' : 'border-dashed border-zinc-300 hover:bg-zinc-50')}
            >
              <div className="font-semibold">{l.label}</div>
              <div className={cx('mt-1 text-xs text-pretty', settings.level === l.id ? 'text-white/70' : 'text-zinc-500')}>{l.blurb}</div>
            </button>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-3 border-t border-dashed border-zinc-300 pt-6">
          <div>
            <p className="font-semibold">Question sets</p>
            <p className="text-sm text-zinc-500">
              <Num value={planCount} /> questions in your plan. Switching a set off pauses its reviews; progress is kept.
            </p>
          </div>
          <button className="btn btn-sm" onClick={() => saveSets(defaultSets(settings.level))} disabled={!settings.sets || settings.sets.join() === defaultSets(settings.level).join()}>
            Reset to recommended
          </button>
        </div>
        <div className="mt-4">
          <SetPicker questions={questions} level={settings.level} value={currentSets} onChange={(next) => next.length && saveSets(next)} hidePremium={settings.hidePremium} />
        </div>
      </Section>

      <Section title="Target companies">
        <p className="mb-4 text-sm text-zinc-500">Questions these companies ask join your plan and come first in your queue.</p>
        <CompanyPicker value={settings.companies} onChange={(next) => saveSettings({ companies: next })} questions={questions} />
      </Section>

      <Section title="Weekly plan">
        <p className="mb-4 text-sm text-zinc-500">
          {settings.weekly ? 'Your own numbers. Reset to go back to what fits ' : 'Worked out from '}
          {formatDaily(settings.dailyMinutes ?? 60)} a day. Set a track to 0 to pause new ones (reviews keep coming).
        </p>
        <WeeklyPicker
          value={weeklyOf(settings, plan.tracks)}
          onChange={(next) => saveSettings({ weekly: next })}
          tracks={plan.tracks}
          recommended={paceFor(settings.level, plan.tracks, settings.dailyMinutes ?? 60)}
        />
      </Section>

      <Section title="Reviews">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="label">Longest gap between reviews</span>
            <select className="input mt-1 w-full" value={settings.maxIntervalDays} onChange={(e) => saveSettings({ maxIntervalDays: Number(e.target.value) })}>
              {[30, 45, 60, 90, 180].map((d) => (
                <option key={d} value={d}>
                  {d} days
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">Target recall</span>
            <select className="input mt-1 w-full" value={settings.desiredRetention} onChange={(e) => saveSettings({ desiredRetention: Number(e.target.value) })}>
              <option value={0.85}>85%: fewer reviews</option>
              <option value={0.9}>90%: balanced (default)</option>
              <option value={0.93}>93%: more reviews</option>
            </select>
          </label>
          <label className="flex items-center gap-2 self-end text-sm">
            <input type="checkbox" className="size-4 accent-brand" checked={settings.hidePremium} onChange={(e) => saveSettings({ hidePremium: e.target.checked })} />
            Hide premium (paid) questions from new picks
          </label>
        </div>
      </Section>

      <Section title="Backup & restore">
        <p className="text-sm text-zinc-600">
          Your progress lives only in this browser ({cards.length} questions, {reviews.length} reviews). Clearing site data or switching browsers loses it. Download a backup regularly.
        </p>
        <p className="mt-1 text-xs text-zinc-500">
          Last backup: {settings.lastBackupAt ? new Date(settings.lastBackupAt).toLocaleString() : 'never'} · Persistent storage:{' '}
          {persisted == null ? '…' : persisted ? 'granted ✓' : (
            <button className="underline" onClick={async () => setPersisted(await requestPersistentStorage())}>
              not granted (request)
            </button>
          )}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button className="btn btn-primary" onClick={() => downloadBackup()}>
            Download backup (.json)
          </button>
          <label className="ml-2 flex items-center gap-2 text-sm">
            <span className="label">Remind every</span>
            <select className="input" value={settings.backupIntervalDays} onChange={(e) => saveSettings({ backupIntervalDays: Number(e.target.value) })}>
              {[3, 5, 7].map((d) => (
                <option key={d} value={d}>
                  {d} days
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-dashed border-zinc-300 pt-4">
          <select className="input" value={mode} onChange={(e) => setMode(e.target.value as ImportMode)} aria-label="Import mode">
            <option value="merge">Merge (keep newest per question)</option>
            <option value="replace">Replace everything</option>
          </select>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
          <button className="btn" onClick={() => fileRef.current?.click()}>
            Import backup…
          </button>
        </div>
        {msg && <p className={cx('mt-2 text-sm', msg.ok ? 'text-emerald-700' : 'text-red-700')}>{msg.text}</p>}
      </Section>

      <Section title="Danger zone">
        <button
          className="btn btn-danger"
          onClick={async () => {
            if (!confirm('Delete ALL progress, notes, custom questions and settings from this browser? Download a backup first. This cannot be undone.')) return
            await wipeEverything()
          }}
        >
          Reset everything
        </button>
      </Section>

      <ContributeLinks className="text-xs text-zinc-500" />
      <DesignCredit className="text-xs text-zinc-500" />
      <p className="text-xs text-zinc-500">
        Question bank v{SEED_VERSION} · {questions.length} questions. Grind stores titles and links only; problem statements live on LeetCode, GreatFrontEnd, Hello Interview and DataLemur.
      </p>
    </div>
  )
}
