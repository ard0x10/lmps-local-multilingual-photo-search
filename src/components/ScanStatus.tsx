import { useTranslation } from 'react-i18next'
import type { ScanState } from '../App'
import type { FolderContents } from '../lib/folder'
import { count } from '../lib/format'

/** Estimates from the scan's own pace, skipping the first batch, which includes model warm-up. */
function minutesLeft(scan: ScanState, total: number): number | null {
  const done = scan.index.scanned + scan.index.failed
  if (!scan.firstVectorAt || done < 8) return null
  const elapsed = performance.now() - scan.firstVectorAt
  if (elapsed < 3000) return null
  const perPhoto = elapsed / done
  return ((total - done) * perPhoto) / 60_000
}

export default function ScanStatus({ folder, scan }: { folder: FolderContents; scan: ScanState }) {
  const { t } = useTranslation()
  const total = folder.photos.length
  const done = scan.index.scanned + scan.index.failed
  const notes: string[] = []
  if (scan.index.failed > 0) notes.push(t('main.unreadable', { count: scan.index.failed }))
  if (folder.heic > 0) notes.push(t('main.heic', { count: folder.heic }))

  if (scan.done) {
    return (
      <div className="status">
        <span>{[t('main.scanned', { count: scan.index.scanned }), ...notes].join(' ')}</span>
      </div>
    )
  }
  const left = minutesLeft(scan, total)
  const share = total > 0 ? done / total : 0
  return (
    <div className="status">
      <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
        <span style={{ width: `${share * 100}%` }} />
      </div>
      <span>
        {[
          t('main.scanning', { done: count(done), total: count(total) }),
          left === null ? null : left < 1 ? t('main.underMinute') : t('main.minutesLeft', { count: Math.round(left) }),
          ...notes,
        ]
          .filter(Boolean)
          .join(' ')}
      </span>
    </div>
  )
}
