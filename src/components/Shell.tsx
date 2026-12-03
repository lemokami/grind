import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router'
import { ArrowUpRight, BookOpen, ChartColumn, ChevronDown, Flame, LayoutGrid, PanelLeft, Search, Settings as SettingsIcon, Zap } from 'lucide-react'
import type { AppData } from '../hooks/useAppData'
import { LEVELS, TRACKS } from '../types'
import { planOf } from '../data/sets'
import { buildToday } from '../lib/queue'
import { reviewsByDay, streak } from '../lib/stats'
import { cx } from './bits'
import { NotificationsMenu, ReviewHost, TimerPill } from './TopbarExtras'
import { GitHubIcon, REPO_URL } from './Credit'

function NavItem({ to, icon, label, badge }: { to: string; icon: ReactNode; label: string; badge?: number }) {
  return (
    <NavLink
      to={to}
      end
      className={({ isActive }) =>
        cx('press group flex h-12 items-center gap-3 rounded-2xl px-2.5 text-[15px] font-medium', isActive ? 'bg-ink text-white' : 'text-zinc-700 hover:bg-zinc-50')
      }
    >
      {({ isActive }) => (
        <>
          <span className={cx('flex size-8 items-center justify-center rounded-lg transition-colors duration-200', isActive ? 'bg-lime text-ink' : 'border border-zinc-200 bg-zinc-50 text-zinc-600')}>{icon}</span>
          <span className="flex-1">{label}</span>
          {badge ? <span className={cx('rounded-md px-1.5 py-0.5 text-xs font-semibold', isActive ? 'bg-white/15 text-white' : 'bg-zinc-100 text-zinc-700')}>{badge}</span> : null}
        </>
      )}
    </NavLink>
  )
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex size-9 items-center justify-center rounded-xl bg-ink">
        <Zap className="size-4.5 fill-lime text-lime" />
      </span>
      <span className="text-xl font-semibold tracking-tight">Grind</span>
    </span>
  )
}

function Sidebar({ data, dueCount }: { data: AppData; dueCount: number }) {
  const { settings, questions, cardById } = data
  const tracks = useMemo(() => {
    const plan = planOf(settings)
    return TRACKS.filter((t) => plan.tracks.includes(t.id)).map((t) => {
      const qs = questions.filter((q) => q.track === t.id && plan.has(q))
      return { ...t, total: qs.length, started: qs.filter((q) => cardById.has(q.id)).length }
    })
  }, [questions, cardById, settings])

  return (
    <aside style={{ '--i': 1 } as CSSProperties} className="enter panel sticky top-[104px] hidden h-[calc(100vh-128px)] min-h-[480px] w-[264px] shrink-0 flex-col p-4 lg:flex">
      <div className="flex items-center justify-between px-2.5 pb-3 pt-1">
        <span className="label">Workspace</span>
        <PanelLeft className="size-4 text-zinc-400" />
      </div>
      <nav className="space-y-1.5">
        <NavItem to="/" icon={<LayoutGrid className="size-4" />} label="Today" badge={dueCount} />
        <NavItem to="/browse" icon={<BookOpen className="size-4" />} label="Questions" />
        <NavItem to="/stats" icon={<ChartColumn className="size-4" />} label="Stats" />
      </nav>
      <div className="mx-2.5 my-5 border-t border-dashed border-zinc-300" />
      <div className="flex items-center justify-between px-2.5 pb-2">
        <span className="label">My tracks</span>
        <span className="label">{tracks.length}</span>
      </div>
      <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto">
        {tracks.map((t) => (
          <li key={t.id}>
            <NavLink to={`/browse?track=${t.id}`} className="press flex items-center gap-3 rounded-2xl px-2.5 py-2 hover:bg-zinc-50">
              <span className="flex size-9 items-center justify-center rounded-xl border border-zinc-200 text-[11px] font-semibold">{t.code}</span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{t.short}</span>
                <span className="block text-xs text-zinc-500">
                  {t.started} / {t.total} started
                </span>
              </span>
            </NavLink>
          </li>
        ))}
      </ul>
      <a
        href={REPO_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="press group mt-3 flex items-center gap-3 rounded-2xl border border-dashed border-zinc-300 p-3 hover:border-ink hover:bg-zinc-50"
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-ink text-white">
          <GitHubIcon className="size-4" />
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-sm font-semibold">Contribute</span>
          <span className="block truncate text-xs text-zinc-500">Open source on GitHub</span>
        </span>
        <ArrowUpRight className="size-4 text-zinc-400 transition-transform duration-200 ease-snappy group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" />
      </a>
      <div className="pt-2">
        <NavItem to="/settings" icon={<SettingsIcon className="size-4" />} label="Settings" />
      </div>
    </aside>
  )
}

function SearchBox() {
  const navigate = useNavigate()
  const ref = useRef<HTMLInputElement>(null)
  const [q, setQ] = useState('')
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        ref.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <form
      className="hidden h-14 min-w-0 flex-1 items-center gap-3 rounded-2xl bg-white px-4 sm:flex md:max-w-[450px]"
      onSubmit={(e) => {
        e.preventDefault()
        navigate(`/browse?q=${encodeURIComponent(q.trim())}`)
        ref.current?.blur()
      }}
      role="search"
    >
      <Search className="size-5 shrink-0 text-zinc-400" />
      <input ref={ref} autoComplete="off" data-1p-ignore data-lpignore="true" data-form-type="other" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search questions, tracks, patterns" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-zinc-400" aria-label="Search questions" />
      <kbd className="hidden rounded-md bg-zinc-100 px-1.5 py-0.5 text-[11px] font-medium text-zinc-600 sm:block">⌘K</kbd>
    </form>
  )
}

function Topbar({ data, due, fresh }: { data: AppData; due: number; fresh: number }) {
  const navigate = useNavigate()
  const { settings, reviews } = data
  const days = useMemo(() => streak(reviewsByDay(reviews)), [reviews])
  const level = LEVELS.find((l) => l.id === settings.level)?.label
  const initials = (settings.name.trim() || 'You')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <header className="flex items-center gap-3 sm:gap-4">
      <span className="hidden w-[264px] shrink-0 px-3 lg:block">
        <Logo />
      </span>
      <span className="lg:hidden">
        <span className="flex size-10 items-center justify-center rounded-xl bg-ink">
          <Zap className="size-5 fill-lime text-lime" />
        </span>
      </span>
      <SearchBox />
      <button className="press flex size-14 shrink-0 items-center justify-center rounded-2xl bg-white sm:hidden" onClick={() => navigate('/browse?focus=1')} aria-label="Search questions">
        <Search className="size-5" />
      </button>
      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <TimerPill data={data} />
        <span className="hidden h-14 items-center gap-2.5 rounded-2xl bg-white px-4 text-[15px] font-medium 2xl:flex">
          <Flame className="size-4.5 text-zinc-500" />
          {days}-day streak · {level}
        </span>
        <NotificationsMenu data={data} due={due} fresh={fresh} />
        <button className="press hidden h-14 items-center gap-3 rounded-2xl bg-white pl-2 pr-4 text-left hover:bg-zinc-50 sm:flex" onClick={() => navigate('/settings')}>
          <span className="flex size-10 items-center justify-center rounded-full bg-lime text-sm font-semibold">{initials}</span>
          <span className="leading-tight">
            <span className="block text-[15px] font-medium">{settings.name.trim() || 'Your profile'}</span>
            <span className="block text-xs text-zinc-500">
              {level} · {planOf(settings).tracks.length} tracks
            </span>
          </span>
          <ChevronDown className="ml-2 size-4 text-zinc-500" />
        </button>
      </div>
    </header>
  )
}

function MobileNav() {
  const items = [
    { to: '/', label: 'Today' },
    { to: '/browse', label: 'Questions' },
    { to: '/stats', label: 'Stats' },
    { to: '/settings', label: 'Settings' },
  ]
  return (
    <nav className="flex gap-1 overflow-x-auto rounded-2xl bg-white p-1.5 lg:hidden">
      {items.map((i) => (
        <NavLink key={i.to} to={i.to} end className={({ isActive }) => cx('press flex-1 whitespace-nowrap rounded-xl px-3 py-2 text-center text-sm font-medium', isActive ? 'bg-ink text-white' : 'text-zinc-600')}>
          {i.label}
        </NavLink>
      ))}
    </nav>
  )
}

export function Shell({ data, children }: { data: AppData; children: ReactNode }) {
  const due = useMemo(() => buildToday(data.questions, data.cards, data.settings), [data.questions, data.cards, data.settings])
  const { pathname } = useLocation()
  return (
    <div className="mx-auto max-w-[1560px] px-3 pb-3 sm:px-6 sm:pb-6">
      {/* Top bar and (on phones) the tab nav stay pinned; only the page content scrolls. */}
      <div className="enter sticky top-0 z-30 -mx-3 flex flex-col gap-3 bg-canvas/85 px-3 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 sm:py-6">
        <Topbar data={data} due={due.due.length} fresh={due.fresh.length} />
        <MobileNav />
      </div>
      <div className="flex items-start gap-6">
        <Sidebar data={data} dueCount={due.due.length + due.fresh.length} />
        {/* Re-keyed per route so each page eases in. */}
        <main key={pathname} className="enter min-w-0 flex-1">
          {children}
        </main>
      </div>
      <ReviewHost data={data} />
    </div>
  )
}
