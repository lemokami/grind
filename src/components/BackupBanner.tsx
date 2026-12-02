import { useState } from 'react'
import { HardDriveDownload } from 'lucide-react'
import { backupDue, downloadBackup } from '../lib/backup'
import { saveSettings } from '../db/db'
import { addDays, startOfDay } from '../lib/dates'
import type { Settings } from '../types'

export function BackupBanner({ settings, hasProgress }: { settings: Settings; hasProgress: boolean }) {
  const [busy, setBusy] = useState(false)
  if (!backupDue(settings, hasProgress)) return null
  const last = settings.lastBackupAt ? new Date(settings.lastBackupAt).toLocaleDateString() : 'never'
  return (
    <div role="status" className="mb-6 flex flex-wrap items-center gap-4 rounded-[28px] bg-brand p-4 pl-5 text-white">
      <span className="flex size-10 items-center justify-center rounded-xl bg-white/15">
        <HardDriveDownload className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Time to back up your progress</p>
        <p className="text-sm text-white/75">It only lives in this browser. Last backup: {last}.</p>
      </div>
      <div className="flex gap-2">
        <button
          className="btn btn-lime"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            await downloadBackup()
            setBusy(false)
          }}
        >
          Download backup
        </button>
        <button className="btn border-white/30 bg-transparent text-white hover:bg-white/10" onClick={() => saveSettings({ backupSnoozedUntil: addDays(startOfDay(new Date()), 1).toISOString() })}>
          Remind me tomorrow
        </button>
      </div>
    </div>
  )
}
