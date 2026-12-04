import { useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { Photo } from '../lib/folder'

interface Props {
  photos: Photo[]
  /** The ranking as it was when the viewer opened, so a running scan does not reshuffle it. */
  results: number[]
  at: number
  onMove: (at: number) => void
  onClose: () => void
}

export default function Viewer({ photos, results, at, onMove, onClose }: Props) {
  const { t } = useTranslation()
  const photo = photos[results[at]]
  const url = useMemo(() => URL.createObjectURL(photo.file), [photo.file])
  useEffect(() => () => URL.revokeObjectURL(url), [url])
  const closeButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeButton.current?.focus()
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowLeft' && at > 0) onMove(at - 1)
      else if (e.key === 'ArrowRight' && at < results.length - 1) onMove(at + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [at, results.length, onMove, onClose])

  const name = photo.path.split('/').pop()
  return (
    <div
      className="viewer"
      role="dialog"
      aria-modal="true"
      aria-label={name}
      onClick={(e) => {
        // A click anywhere except the photo and the controls closes the viewer.
        const target = e.target as HTMLElement
        if (!target.closest('img, button')) onClose()
      }}
    >
      <div className="bar">
        <button ref={closeButton} type="button" className="btn" onClick={onClose}>
          {t('viewer.close')}
        </button>
        <span>{name}</span>
        <span className="meta">{photo.path.split('/').join(' / ')}</span>
        <span className="spacer" />
        <span className="meta">{t('viewer.position', { n: at + 1, total: results.length })}</span>
      </div>
      <div className="img">
        <button type="button" className="nav l" aria-label={t('viewer.previous')} disabled={at === 0} onClick={() => onMove(at - 1)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="m15 6-6 6 6 6" />
          </svg>
        </button>
        <img src={url} alt={name} />
        <button
          type="button"
          className="nav r"
          aria-label={t('viewer.next')}
          disabled={at === results.length - 1}
          onClick={() => onMove(at + 1)}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="m9 6 6 6-6 6" />
          </svg>
        </button>
      </div>
    </div>
  )
}
