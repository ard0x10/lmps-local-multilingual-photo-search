import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ScanState } from '../App'
import FolderPicker from '../components/FolderPicker'
import ResultGrid from '../components/ResultGrid'
import ScanStatus from '../components/ScanStatus'
import SettingsSheet from '../components/SettingsSheet'
import Viewer from '../components/Viewer'
import type { Engine } from '../lib/engine'
import type { FolderContents } from '../lib/folder'
import type { ModelId } from '../lib/models'

interface Props {
  engine: Engine
  model: ModelId
  folder: FolderContents
  scan: ScanState
  error: string | null
  onFolder: (f: FolderContents) => void
  onModel: (id: ModelId) => void
}

const PAGE = 60
const QUERY_DELAY_MS = 250

export default function SearchScreen({ engine, model, folder, scan, error, onFolder, onModel }: Props) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [queryVector, setQueryVector] = useState<Float32Array | null>(null)
  const [limit, setLimit] = useState(PAGE)
  const [viewer, setViewer] = useState<{ photos: number[]; at: number } | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const latestQuery = useRef(0)

  useEffect(() => {
    const text = query.trim()
    const id = ++latestQuery.current
    if (!text) return
    const timer = setTimeout(() => {
      void engine.embedQuery(text).then((v) => {
        if (id !== latestQuery.current) return
        setQueryVector(v)
        setLimit(PAGE)
      })
    }, QUERY_DELAY_MS)
    return () => clearTimeout(timer)
  }, [query, engine])

  // An emptied box shows the hint at once, without waiting for the model.
  const activeVector = query.trim() ? queryVector : null

  // scan.version changes with every batch of vectors, so the ranking follows the scan.
  const results = useMemo(
    () => (activeVector ? scan.index.search(activeVector, limit) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeVector, limit, scan.index, scan.version],
  )

  return (
    <div className="app">
      <header className="topbar">
        <span className="wm">{t('app.name')}</span>
        <span className="chip">
          <span>
            {folder.name} · {t('main.photoCount', { count: folder.photos.length })}
          </span>
          <FolderPicker className="btn" onPicked={onFolder}>
            {t('main.change')}
          </FolderPicker>
        </span>
        <span className="spacer" />
        <button type="button" className="icon-btn" aria-label={t('main.settings')} title={t('main.settings')} onClick={() => setSettingsOpen(true)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="12" cy="12" r="3" />
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" />
          </svg>
        </button>
      </header>

      <section className="search">
        <label className="box">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={model === 'multilingual' ? t('main.placeholderMultilingual') : t('main.placeholderSmall')}
            aria-label={t('main.searchLabel')}
            autoFocus
            spellCheck={false}
          />
        </label>
        <ScanStatus folder={folder} scan={scan} />
        {error && (
          <p className="small" role="alert">
            {t('error.generic', { message: error })}
          </p>
        )}
      </section>

      {!activeVector ? (
        <p className="empty">{scan.index.scanned === 0 && query.trim() ? t('main.waiting') : t('main.hint')}</p>
      ) : results.length === 0 ? (
        <p className="empty">{t('main.waiting')}</p>
      ) : (
        <ResultGrid
          photos={folder.photos}
          results={results}
          onOpen={(at) => setViewer({ photos: results, at })}
          onMore={() => setLimit((l) => (results.length >= l ? l + PAGE : l))}
        />
      )}

      {viewer && (
        <Viewer
          photos={folder.photos}
          results={viewer.photos}
          at={viewer.at}
          onMove={(at) => setViewer({ ...viewer, at })}
          onClose={() => setViewer(null)}
        />
      )}
      {settingsOpen && (
        <SettingsSheet
          current={model}
          onClose={(chosen) => {
            setSettingsOpen(false)
            if (chosen !== model) onModel(chosen)
          }}
        />
      )}
    </div>
  )
}
