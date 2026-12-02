import { useState } from 'react'
import { saveSettings, requestPersistentStorage } from '../db/db'
import { LEVELS, LEVEL_RANK, TRACKS, type Level, type Question, type Settings, type Track } from '../types'
import { cx } from '../components/bits'

export function Onboarding({ settings, questions }: { settings: Settings; questions: Question[] }) {
  const [level, setLevel] = useState<Level>(settings.level)
  const [tracks, setTracks] = useState<Track[]>(settings.tracks)
  const [newPerDay, setNewPerDay] = useState(settings.newPerDay)
  const [backupIntervalDays, setBackupIntervalDays] = useState(settings.backupIntervalDays)
  const [hidePremium, setHidePremium] = useState(settings.hidePremium)

  const count = questions.filter((q) => tracks.includes(q.track) && LEVEL_RANK[q.level] <= LEVEL_RANK[level] && !(hidePremium && q.premium)).length
  const toggle = (t: Track) => setTracks((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : TRACKS.map((x) => x.id).filter((x) => x === t || cur.includes(x))))

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight">Welcome to Grind</h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        Solve a few questions a day. Rate how hard each one was, and Grind brings it back right before you'd forget it (spaced repetition). Everything stays in this browser.
      </p>

      <section className="mt-8">
        <h2 className="label">Target level</h2>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {LEVELS.map((l) => (
            <button
              key={l.id}
              onClick={() => setLevel(l.id)}
              className={cx('card p-3 text-left transition', level === l.id ? 'border-emerald-500 ring-2 ring-emerald-500/30' : 'hover:border-zinc-400')}
            >
              <div className="font-semibold">{l.label}</div>
              <div className="mt-1 text-xs text-zinc-500">{l.blurb}</div>
            </button>
          ))}
        </div>
      </section>

      <section className="mt-6">
        <h2 className="label">Tracks</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          {TRACKS.map((t) => (
            <button
              key={t.id}
              onClick={() => toggle(t.id)}
              aria-pressed={tracks.includes(t.id)}
              className={cx('btn', tracks.includes(t.id) && 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200')}
            >
              {tracks.includes(t.id) ? '✓ ' : ''}
              {t.label}
            </button>
          ))}
        </div>
      </section>

      <section className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="label">New questions per day</span>
          <input type="number" min={0} max={20} className="input mt-1 w-full" value={newPerDay} onChange={(e) => setNewPerDay(Math.max(0, Math.min(20, Number(e.target.value))))} />
          <span className="mt-1 block text-xs text-zinc-500">Rotates across your tracks. Reviews come on top.</span>
        </label>
        <label className="block">
          <span className="label">Backup reminder every</span>
          <select className="input mt-1 w-full" value={backupIntervalDays} onChange={(e) => setBackupIntervalDays(Number(e.target.value))}>
            {[3, 5, 7].map((d) => (
              <option key={d} value={d}>
                {d} days
              </option>
            ))}
          </select>
        </label>
      </section>

      <label className="mt-4 flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 accent-emerald-600" checked={hidePremium} onChange={(e) => setHidePremium(e.target.checked)} />
        Hide questions that need a paid subscription (LeetCode / GreatFrontEnd / Hello Interview premium)
      </label>

      <div className="mt-8 flex items-center gap-4">
        <button
          className="btn btn-primary px-5 py-2 text-base"
          disabled={!tracks.length}
          onClick={async () => {
            await saveSettings({ onboarded: true, level, tracks, newPerDay, backupIntervalDays, hidePremium, createdAt: new Date().toISOString() })
            requestPersistentStorage()
          }}
        >
          Start grinding →
        </button>
        <span className="text-sm text-zinc-500">{count} questions in your pool</span>
      </div>
    </div>
  )
}
