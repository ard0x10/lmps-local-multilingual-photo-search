import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import FolderPicker from '../components/FolderPicker'
import type { FolderContents } from '../lib/folder'

export default function PickScreen({ onPicked }: { onPicked: (f: FolderContents) => void }) {
  const { t } = useTranslation()
  const [emptyFolder, setEmptyFolder] = useState<string | null>(null)

  const picked = (f: FolderContents) => {
    if (f.photos.length === 0 && f.heic === 0) setEmptyFolder(f.name)
    else onPicked(f)
  }

  return (
    <main className="center">
      <div className="card">
        <h1 className="wordmark">{t('app.name')}</h1>
        <p className="fullname">{t('app.fullName')}</p>
        <p className="lead">{t('pick.lead')}</p>
        <p className="pick-action">
          <FolderPicker className="btn primary" onPicked={picked}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            </svg>
            {t('pick.choose')}
          </FolderPicker>
        </p>
        {emptyFolder && (
          <p className="small" role="alert">
            {t('pick.empty', { name: emptyFolder })}
          </p>
        )}
        <p className="small">{t('pick.noMemory')}</p>
      </div>
    </main>
  )
}
