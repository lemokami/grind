import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Bell, CalendarCheck, HardDriveDownload, Pause, Play, ShieldCheck, Timer as TimerIcon } from 'lucide-react'
import type { AppData } from '../hooks/useAppData'
import { formatClock, toggleTimer, useActiveTimers } from '../lib/timer'
import { openReview, useReviewHost } from '../lib/reviewHost'
import { backupDue, downloadBackup } from '../lib/backup'
import { daysBetween } from '../lib/dates'
import { ReviewPanel } from './ReviewPanel'
import { cx, trackOf } from './bits'

/** Shows the running (or paused) question timer in the top bar. Click to jump back into the question. */
export function TimerPill({ data }: { data: AppData }) {
  const timers = useActiveTimers()
  const t = timers[0]
  const q = t && data.questionById.get(t.id)
  if (!t || !q) return null
  const over = t.elapsedSec > trackOf(q.track).minutes * 60
  return (
    <div className={cx('enter flex h-14 items-center gap-1 rounded-2xl pl-1 pr-1.5', over ? 'bg-amber-100' : 'bg-lime')} role="group" aria-label="Question timer">
      <button className="press flex h-12 min-w-0 items-center gap-2.5 rounded-xl px-3 text-left hover:bg-black/5" onClick={() => openReview(q.id)} title={`Back to ${q.title}`}>
        <TimerIcon className={cx('size-4.5 shrink-0', t.running && 'animate-pulse motion-reduce:animate-none')} />
        <span className="hidden max-w-[150px] min-w-0 leading-tight md:block">
          <span className="block truncate text-sm font-semibold">{q.title}</span>
          <span className="block text-xs text-ink/60">{t.running ? 'Running' : 'Paused'}{timers.length > 1 ? ` · +${timers.length - 1} more` : ''}</span>
        </span>
        <span className="text-[17px] font-semibold tabular-nums">{formatClock(t.elapsedSec)}</span>
      </button>
      <button className="press flex size-9 shrink-0 items-center justify-center rounded-lg bg-ink text-white" onClick={() => toggleTimer(q.id)} aria-label={t.running ? 'Pause timer' : 'Resume timer'}>
        {t.running ? <Pause className="size-3.5" fill="currentColor" /> : <Play className="size-3.5" fill="currentColor" />}
      </button>
    </div>
  )
}

/** Bell menu: running timers, what's due today, and backup status. */
export function NotificationsMenu({ data, due, fresh }: { data: AppData; due: number; fresh: number }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const timers = useActiveTimers()
  const { settings, reviews } = data
  const needsBackup = backupDue(settings, reviews.length > 0)
  const lastBackupDays = settings.lastBackupAt ? daysBetween(new Date(settings.lastBackupAt), new Date()) : null
  const count = (needsBackup ? 1 : 0) + timers.length + (due > 0 ? 1 : 0)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const go = (fn: () => void) => {
    setOpen(false)
    fn()
  }

  return (
    <div className="relative" ref={ref}>
      <button
        className={cx('press relative flex size-14 items-center justify-center rounded-2xl bg-white hover:bg-zinc-50', open && 'ring-2 ring-ink')}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={count ? `Notifications (${count})` : 'Notifications'}
      >
        <Bell className="size-5" />
        {count > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-semibold text-white ring-2 ring-canvas">
            {count}
          </span>
        )}
      </button>

      {open && (
        <div role="menu" className="enter absolute right-0 top-16 z-40 w-[min(360px,calc(100vw-24px))] rounded-2xl border border-zinc-200 bg-white p-2 shadow-xl" style={{ animationDuration: '220ms' }}>
          <p className="px-3 pb-1 pt-2 text-xs font-medium uppercase tracking-wide text-zinc-500">Notifications</p>

          {timers.map((t) => {
            const q = data.questionById.get(t.id)
            if (!q) return null
            return (
              <button key={t.id} role="menuitem" onClick={() => go(() => openReview(q.id))} className="press flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-zinc-50">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-lime">
                  <TimerIcon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{q.title}</span>
                  <span className="block text-xs text-zinc-500">
                    Timer {t.running ? 'running' : 'paused'} · {formatClock(t.elapsedSec)}
                  </span>
                </span>
                <span className="text-xs font-medium text-brand">Open</span>
              </button>
            )
          })}

          <button role="menuitem" onClick={() => go(() => navigate('/'))} className="press flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-zinc-50">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <CalendarCheck className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{due + fresh === 0 ? 'All done for today' : `${due} ${due === 1 ? 'review' : 'reviews'} and ${fresh} new today`}</span>
              <span className="block text-xs text-zinc-500">{due + fresh === 0 ? 'Come back tomorrow' : 'Open your queue'}</span>
            </span>
          </button>

          {needsBackup ? (
            <button role="menuitem" onClick={() => go(() => downloadBackup())} className="press flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-zinc-50">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
                <HardDriveDownload className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">Backup due</span>
                <span className="block text-xs text-zinc-500">Last backup: {lastBackupDays == null ? 'never' : `${lastBackupDays}d ago`} · tap to download</span>
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-3 rounded-xl p-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <ShieldCheck className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">Backup up to date</span>
                <span className="block text-xs text-zinc-500">{lastBackupDays == null ? 'Nothing to back up yet' : `Last backup ${lastBackupDays === 0 ? 'today' : `${lastBackupDays}d ago`}`}</span>
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/** Renders the review window for whatever the top bar / notifications asked to open. */
export function ReviewHost({ data }: { data: AppData }) {
  const id = useReviewHost()
  const q = id ? data.questionById.get(id) : undefined
  if (!q) return null
  return <ReviewPanel key={q.id} question={q} card={data.cardById.get(q.id)} settings={data.settings} onClose={() => openReview(null)} />
}
