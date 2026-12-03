import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { useAppData, type AppData } from './hooks/useAppData'
import { Onboarding } from './pages/Onboarding'
import { Today } from './pages/Today'
import { Browse } from './pages/Browse'
import { Stats } from './pages/Stats'
import { CompaniesPage } from './pages/CompaniesPage'
import { PlanPage } from './pages/Plan'
import { SettingsPage } from './pages/Settings'
import { BackupBanner } from './components/BackupBanner'
import { Shell } from './components/Shell'
import { Toaster } from './components/Toast'

function BrowseRoute({ data }: { data: AppData }) {
  // Remount when the query string changes so sidebar links / search reset the filters.
  const { search } = useLocation()
  return <Browse key={search} data={data} />
}

export default function App() {
  const data = useAppData()
  if (data.loading) return <div className="p-8 text-sm text-zinc-500">Loading…</div>
  if (!data.settings.onboarded) return <Onboarding settings={data.settings} questions={data.questions} />

  return (
    <HashRouter>
      <Toaster />
      <Shell data={data}>
        <BackupBanner settings={data.settings} hasProgress={data.reviews.length > 0} />
        <Routes>
          <Route path="/" element={<Today data={data} />} />
          <Route path="/browse" element={<BrowseRoute data={data} />} />
          <Route path="/plan" element={<PlanPage data={data} />} />
          <Route path="/companies" element={<CompaniesPage data={data} />} />
          <Route path="/stats" element={<Stats data={data} />} />
          <Route path="/settings" element={<SettingsPage data={data} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Shell>
    </HashRouter>
  )
}
