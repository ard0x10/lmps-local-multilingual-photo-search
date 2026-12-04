import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { megabytes } from '../lib/format'
import { MODELS, totalBytes, type ModelId } from '../lib/models'

export default function SettingsSheet({ current, onClose }: { current: ModelId; onClose: (chosen: ModelId) => void }) {
  const { t } = useTranslation()
  const [chosen, setChosen] = useState<ModelId>(current)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose(current)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [current, onClose])

  const option = (id: ModelId, title: string, note: string) => (
    <label className={`option${chosen === id ? ' on' : ''}`}>
      <input type="radio" name="model" checked={chosen === id} onChange={() => setChosen(id)} />
      <span className="radio" aria-hidden="true" />
      <span>
        <b>{title}</b>
        <span className="model-name">{MODELS[id].name}</span>
        <span>{note}</span>
      </span>
    </label>
  )

  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose(current)}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <h2 id="settings-title">{t('settings.title')}</h2>
        <fieldset>
          <legend>{t('settings.model')}</legend>
          {option('multilingual', t('settings.multilingual', { size: megabytes(totalBytes(MODELS.multilingual)) }), t('settings.multilingualNote'))}
          {option('small', t('settings.small', { size: megabytes(totalBytes(MODELS.small)) }), t('settings.smallNote'))}
        </fieldset>
        <p className="small">{t('settings.changeNote')}</p>
        <h3>{t('settings.privacy')}</h3>
        <p className="small">{t('settings.privacyNote')}</p>
        <div className="foot">
          <button type="button" className="btn" onClick={() => onClose(chosen)}>
            {t('settings.done')}
          </button>
        </div>
      </div>
    </div>
  )
}
