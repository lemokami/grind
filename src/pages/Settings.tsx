import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { AppData } from '../hooks/useAppData'
import { saveSettings, requestPersistentStorage } from '../db/db'
import { LEVELS, TRACKS, type Track } from '../types'
import { downloadBackup, importBackup, parseBackup, type ImportMode } from '../lib/backup'
import { wipeEverything } from '../lib/actions'
import { SEED_VERSION } from '../data'
import { cx } from '../components/bits'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card p-4">
      <h2 className="mb-3 font-semibold">{title}</h2>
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

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(false))
  }, [])

  const toggleTrack = (t: Track) => {
    const next = settings.tracks.includes(t) ? settings.tracks.filter((x) => x !== t) : TRACKS.map((x) => x.id).filter((x) => x === t || settings.tracks.includes(x))
    if (next.length) saveSettings({ tracks: next })
  }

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
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Settings</h1>

      <Section title="Level">
        <div className="grid gap-2 sm:grid-cols-3">
          {LEVELS.map((l) => (
            <button key={l.id} onClick={() => saveSettings({ level: l.id })} className={cx('rounded-lg border p-3 text-left', settings.level === l.id ? 'border-emerald-500 ring-2 ring-emerald-500/30' : 'border-zinc-200 hover:border-zinc-400 dark:border-zinc-800')}>
              <div className="font-semibold">{l.label}</div>
              <div className="mt-1 text-xs text-zinc-500">{l.blurb}</div>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Tracks">
        <div className="flex flex-wrap gap-2">
          {TRACKS.map((t) => (
            <button key={t.id} onClick={() => toggleTrack(t.id)} aria-pressed={settings.tracks.includes(t.id)} className={cx('btn', settings.tracks.includes(t.id) && 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200')}>
              {settings.tracks.includes(t.id) ? '✓ ' : ''}
              {t.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-zinc-500">Turning a track off pauses its reviews too. Progress is kept.</p>
      </Section>

      <Section title="Daily load">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="label">New questions per day (all tracks)</span>
            <input type="number" min={0} max={20} className="input mt-1 w-full" value={settings.newPerDay} onChange={(e) => saveSettings({ newPerDay: Math.max(0, Math.min(20, Number(e.target.value))) })} />
          </label>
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
            <input type="checkbox" className="size-4 accent-emerald-600" checked={settings.hidePremium} onChange={(e) => saveSettings({ hidePremium: e.target.checked })} />
            Hide premium (paid) questions from new picks
          </label>
        </div>
      </Section>

      <Section title="Backup & restore">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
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
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <select className="input" value={mode} onChange={(e) => setMode(e.target.value as ImportMode)} aria-label="Import mode">
            <option value="merge">Merge (keep newest per question)</option>
            <option value="replace">Replace everything</option>
          </select>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
          <button className="btn" onClick={() => fileRef.current?.click()}>
            Import backup…
          </button>
        </div>
        {msg && <p className={cx('mt-2 text-sm', msg.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400')}>{msg.text}</p>}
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

      <p className="text-xs text-zinc-500">
        Question bank v{SEED_VERSION} · {questions.length} questions. Grind stores titles and links only; problem statements live on LeetCode, GreatFrontEnd, Hello Interview and DataLemur.
      </p>
    </div>
  )
}
