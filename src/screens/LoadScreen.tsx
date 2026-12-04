import { useTranslation } from 'react-i18next'
import type { LoadProgress } from '../lib/engine'
import { MODELS, totalBytes, type ModelId } from '../lib/models'
import { megabytes } from '../lib/format'

interface Props {
  model: ModelId | null
  progress: LoadProgress
  fromCache: boolean
  failed: boolean
  onRetry: () => void
  onUseSmall: () => void
}

export default function LoadScreen({ model, progress, fromCache, failed, onRetry, onUseSmall }: Props) {
  const { t } = useTranslation()
  const total = model ? totalBytes(MODELS[model]) : 0
  const share = total > 0 ? Math.min(1, progress.loaded / total) : 0

  return (
    <main className="center">
      <div className="card">
        <h1 className="wordmark">{t('app.name')}</h1>
        <p className="fullname">{t('app.fullName')}</p>
        <p className="lead">{t('load.lead')}</p>
        {failed ? (
          <>
            <p className="small" role="alert">
              {t('load.failed')}
            </p>
            <button type="button" className="btn" onClick={onRetry}>
              {t('load.retry')}
            </button>
          </>
        ) : (
          <>
            <div
              className="progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(share * 100)}
              aria-label={fromCache ? t('load.preparing') : t('load.downloading')}
            >
              <span style={{ width: `${share * 100}%` }} />
            </div>
            <div className="progress-label">
              <span>{fromCache ? t('load.preparing') : t('load.downloading')}</span>
              {!fromCache && model && <span>{t('load.megabytes', { loaded: megabytes(progress.loaded), total: megabytes(total) })}</span>}
            </div>
            {!fromCache && <p className="small">{t('load.once')}</p>}
            {!fromCache && model === 'multilingual' && (
              <button type="button" className="link" onClick={onUseSmall}>
                {t('load.useSmall', { size: megabytes(totalBytes(MODELS.small)) })}
              </button>
            )}
          </>
        )}
      </div>
    </main>
  )
}
