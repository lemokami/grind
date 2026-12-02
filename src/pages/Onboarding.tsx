import { useState } from 'react'
import { saveSettings, requestPersistentStorage } from '../db/db'
import { LEVELS, LEVEL_RANK, TRACKS, type Level, type Question, type Settings, type Track } from '../types'
import { cx } from '../components/bits'
import { Logo } from '../components/Shell'

export function Onboarding({ settings, questions }: { settings: Settings; questions: Question[] }) {
  const [name, setName] = useState(settings.name)
  const [level, setLevel] = useState<Level>(settings.level)
  const [tracks, setTracks] = useState<Track[]>(settings.tracks)
  const [newPerDay, setNewPerDay] = useState(settings.newPerDay)
  const [backupIntervalDays, setBackupIntervalDays] = useState(settings.backupIntervalDays)
  const [hidePremium, setHidePremium] = useState(settings.hidePremium)

  const count = questions.filter((q) => tracks.includes(q.track) && LEVEL_RANK[q.level] <= LEVEL_RANK[level] && !(hidePremium && q.premium)).length
  const toggle = (t: Track) => setTracks((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : TRACKS.map((x) => x.id).filter((x) => x === t || cur.includes(x))))

  return (
    <div className="mx-auto max-w-3xl px-3 py-6 sm:py-10">
      <div className="mb-6 px-2">
        <Logo />
      </div>
      <div className="panel p-6 sm:p-10">
      <h1 className="text-[34px] font-semibold tracking-tight">Welcome to Grind</h1>
      <p className="mt-2 text-[15px] text-zinc-600">
        Solve a few questions a day. Rate how hard each one was, and Grind brings it back right before you'd forget it (spaced repetition). Everything stays in this browser.
      </p>

      <label className="mt-8 block">
        <span className="label">What should we call you? (optional)</span>
        <input className="input mt-1.5 w-full sm:w-80" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your first name" />
      </label>

      <section className="mt-6">
        <h2 className="label">Target level</h2>
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          {LEVELS.map((l) => (
            <button
              key={l.id}
              onClick={() => setLevel(l.id)}
              className={cx('rounded-2xl border p-4 text-left transition', level === l.id ? 'border-ink bg-ink text-white' : 'border-dashed border-zinc-300 hover:bg-zinc-50')}
            >
              <div className="font-semibold">{l.label}</div>
              <div className={cx('mt-1 text-xs', level === l.id ? 'text-white/70' : 'text-zinc-500')}>{l.blurb}</div>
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
              className={cx('btn', tracks.includes(t.id) && 'border-lime bg-lime')}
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
        <input type="checkbox" className="size-4 accent-brand" checked={hidePremium} onChange={(e) => setHidePremium(e.target.checked)} />
        Hide questions that need a paid subscription (LeetCode / GreatFrontEnd / Hello Interview premium)
      </label>

      <div className="mt-8 flex items-center gap-4">
        <button
          className="btn btn-primary h-12 px-6 text-[15px]"
          disabled={!tracks.length}
          onClick={async () => {
            await saveSettings({ onboarded: true, name: name.trim(), level, tracks, newPerDay, backupIntervalDays, hidePremium, createdAt: new Date().toISOString() })
            requestPersistentStorage()
          }}
        >
          Start grinding →
        </button>
        <span className="text-sm text-zinc-500">{count} questions in your pool</span>
      </div>
      </div>
    </div>
  )
}
