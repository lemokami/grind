import { useState } from 'react'
import { backupDue, downloadBackup } from '../lib/backup'
import { saveSettings } from '../db/db'
import { addDays, startOfDay } from '../lib/dates'
import type { Settings } from '../types'

export function BackupBanner({ settings, hasProgress }: { settings: Settings; hasProgress: boolean }) {
  const [busy, setBusy] = useState(false)
  if (!backupDue(settings, hasProgress)) return null
  const last = settings.lastBackupAt ? new Date(settings.lastBackupAt).toLocaleDateString() : 'never'
  return (
    <div role="status" className="border-b border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
        <span className="font-medium">💾 Time to back up your progress.</span>
        <span className="text-amber-800 dark:text-amber-200">
          It only lives in this browser. Last backup: {last}.
        </span>
        <div className="ml-auto flex gap-2">
          <button
            className="btn btn-primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              await downloadBackup()
              setBusy(false)
            }}
          >
            Download backup
          </button>
          <button
            className="btn"
            onClick={() => saveSettings({ backupSnoozedUntil: addDays(startOfDay(new Date()), 1).toISOString() })}
          >
            Remind me tomorrow
          </button>
        </div>
      </div>
    </div>
  )
}
