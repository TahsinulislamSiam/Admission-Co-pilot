import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckCircle2, Search, ShieldCheck, TriangleAlert } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { ragService } from '@/services/ragService'
import { cn } from '@/lib/utils'

const MAX_LENGTH = 2000

/** One verified source record: question, options, correct answer, optional solution. */
function SourceCard({ hit, index }) {
  const { t } = useTranslation()
  const d = hit.document
  const options = Object.entries(d.options || {})
  const labelId = `rag-source-${d.document_id}-${index}`

  return (
    <li>
      <Card role="article" aria-labelledby={labelId}>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">#{hit.rank}</Badge>
            {d.subject && <Badge variant="brand">{d.subject}</Badge>}
            {d.paper && <Badge>{d.paper}</Badge>}
            {d.chapter && <Badge variant="info">{d.chapter}</Badge>}
            {d.language && <Badge variant="purple">{d.language.toUpperCase()}</Badge>}
          </div>

          <p id={labelId} className="whitespace-pre-line font-medium text-slate-900">
            {d.question}
          </p>

          {options.length > 0 && (
            <ul className="grid gap-2 sm:grid-cols-2">
              {options.map(([key, text]) => {
                const correct = key === d.correct_answer
                return (
                  <li
                    key={key}
                    className={cn(
                      'flex items-start gap-2 rounded-xl border px-3 py-2 text-sm',
                      correct
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        : 'border-slate-200 text-slate-700'
                    )}
                  >
                    <span className="font-semibold">{key}.</span>
                    <span className="min-w-0 flex-1 break-words">{text}</span>
                    {correct && (
                      <>
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                        <span className="sr-only">{t('ask.correctOption')}</span>
                      </>
                    )}
                  </li>
                )
              })}
            </ul>
          )}

          <p className="text-sm text-slate-700">
            <span className="font-semibold">{t('ask.correctAnswer')}: </span>
            <span className="font-semibold text-emerald-700">{d.correct_answer}</span>
          </p>

          {d.solution && (
            <div className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">
              <p className="mb-1 font-semibold text-slate-800">{t('ask.solution')}</p>
              <p className="whitespace-pre-line break-words">{d.solution}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </li>
  )
}

/** Question search box + model answer + verified source cards. */
export function RagSearch() {
  const { t } = useTranslation()
  const inputId = useId()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('idle') // idle | loading | done | error
  const [result, setResult] = useState(null)
  const [errorKind, setErrorKind] = useState(null)
  const lastRef = useRef('')

  const trimmed = query.trim()
  const loading = status === 'loading'

  const submit = async (e) => {
    e?.preventDefault()
    if (!trimmed || loading) return
    lastRef.current = trimmed
    setStatus('loading')
    setErrorKind(null)
    try {
      const data = await ragService.ask({ query: trimmed })
      setResult(data)
      setStatus('done')
    } catch (err) {
      setErrorKind(err?.kind || 'server')
      setStatus('error')
    }
  }

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(e)
  }

  return (
    <div className="space-y-6">
      <form onSubmit={submit} className="space-y-3">
        <label htmlFor={inputId} className="block text-sm font-medium text-slate-700">
          {t('ask.label')}
        </label>
        <textarea
          id={inputId}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          maxLength={MAX_LENGTH}
          rows={4}
          placeholder={t('ask.placeholder')}
          className="w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            {query.length}/{MAX_LENGTH}
          </span>
          <Button type="submit" disabled={!trimmed} loading={loading}>
            {!loading && <Search className="h-4 w-4" aria-hidden />}
            {loading ? t('ask.searching') : t('ask.ask')}
          </Button>
        </div>
      </form>

      <div aria-live="polite" aria-busy={loading} className="space-y-6">
        {loading && (
          <Card>
            <CardContent>
              <p className="font-medium text-slate-800">{t('ask.searching')}</p>
              <p className="mt-1 text-sm text-slate-500">{t('ask.coldStartHint')}</p>
            </CardContent>
          </Card>
        )}

        {status === 'error' && (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1">{t(`ask.error.${errorKind}`, t('ask.error.server'))}</span>
            {errorKind !== 'invalid' && errorKind !== 'config' && (
              <Button variant="outline" size="sm" onClick={submit}>
                {t('ask.retry')}
              </Button>
            )}
          </div>
        )}

        {status === 'done' && result && (
          <>
            <section aria-labelledby={`${inputId}-answer`}>
              <h2 id={`${inputId}-answer`} className="mb-2 text-lg font-semibold text-slate-900">
                {t('ask.answerTitle')}
              </h2>
              <Card>
                <CardContent>
                  {result.answer ? (
                    <p className="whitespace-pre-line break-words text-slate-800">{result.answer}</p>
                  ) : (
                    <p className="text-slate-500">{t('ask.noAnswer')}</p>
                  )}
                  <p className="mt-3 text-xs text-slate-500">{t('ask.aiNote')}</p>
                </CardContent>
              </Card>
            </section>

            <section aria-labelledby={`${inputId}-sources`}>
              <h2
                id={`${inputId}-sources`}
                className="mb-1 flex items-center gap-2 text-lg font-semibold text-slate-900"
              >
                <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden />
                {t('ask.sourcesTitle')}
              </h2>
              <p className="mb-3 text-sm text-slate-500">{t('ask.sourcesHint')}</p>
              {result.sources?.length ? (
                <ol className="space-y-3">
                  {result.sources.map((hit, i) => (
                    <SourceCard key={`${hit.document.document_id}-${i}`} hit={hit} index={i} />
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-slate-500">{t('ask.noSources')}</p>
              )}
            </section>

            {result.notice && <p className="text-xs text-slate-500">{result.notice}</p>}
          </>
        )}
      </div>
    </div>
  )
}
