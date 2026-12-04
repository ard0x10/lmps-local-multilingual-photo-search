import { useTranslation } from 'react-i18next'

export default function App() {
  const { t } = useTranslation()

  return (
    <main className="home">
      <h1>{t('app.name')}</h1>
      <p className="full-name">{t('app.fullName')}</p>
      <p>{t('app.tagline')}</p>
    </main>
  )
}
