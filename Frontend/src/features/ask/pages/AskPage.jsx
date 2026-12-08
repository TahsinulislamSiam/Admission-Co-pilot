import { useTranslation } from 'react-i18next'
import { SearchCheck } from 'lucide-react'
import { RagSearch } from '../components/RagSearch'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

/** Question search: ask a question, get an AI answer backed by verified records. */
export default function AskPage() {
  useDocumentTitle('nav.ask')
  const { t } = useTranslation()
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex items-center gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-sm">
          <SearchCheck className="h-6 w-6" aria-hidden />
        </span>
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{t('ask.title')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('ask.subtitle')}</p>
        </div>
      </div>
      <RagSearch />
    </div>
  )
}
