import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router'
import { useAppData } from './hooks/useAppData'
import { Onboarding } from './pages/Onboarding'
import { Today } from './pages/Today'
import { Browse } from './pages/Browse'
import { Stats } from './pages/Stats'
import { SettingsPage } from './pages/Settings'
import { BackupBanner } from './components/BackupBanner'
import { cx } from './components/bits'

const NAV = [
  { to: '/', label: 'Today' },
  { to: '/browse', label: 'Browse' },
  { to: '/stats', label: 'Stats' },
  { to: '/settings', label: 'Settings' },
]

export default function App() {
  const data = useAppData()
  if (data.loading) return <div className="p-8 text-sm text-zinc-500">Loading…</div>
  if (!data.settings.onboarded) return <Onboarding settings={data.settings} questions={data.questions} />

  return (
    <HashRouter>
      <BackupBanner settings={data.settings} hasProgress={data.reviews.length > 0} />
      <header className="border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/80">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3 sm:gap-6">
          <span className="flex items-center gap-2 font-bold tracking-tight">
            <img src="./favicon.svg" alt="" className="size-6" /> <span className="hidden sm:inline">Grind</span>
          </span>
          <nav className="flex gap-1 overflow-x-auto">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end
                className={({ isActive }) =>
                  cx('rounded-md px-2 py-1.5 text-sm font-medium whitespace-nowrap sm:px-3', isActive ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900' : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800')
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">
        <Routes>
          <Route path="/" element={<Today data={data} />} />
          <Route path="/browse" element={<Browse data={data} />} />
          <Route path="/stats" element={<Stats data={data} />} />
          <Route path="/settings" element={<SettingsPage data={data} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </HashRouter>
  )
}
