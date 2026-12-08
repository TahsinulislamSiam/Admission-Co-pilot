import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowLeft, Sparkles, TriangleAlert } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { SkeletonList } from '@/components/ui/Skeleton'
import { MathText } from '../components/MathText'
import { OptionList, SolutionBlock } from '../components/OptionList'
import { useMockAttempt } from '../hooks/useMocktest'
import { mocktestService, errorKey } from '@/services/mocktestService'
import { useMockSessionStore } from '@/store/mockSessionStore'
import { filterReview } from '../lib/mocktest'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useLocale } from '@/hooks/useLocale'
import { ROUTES } from '@/routes/constants'
import { cn, formatDate, formatDuration } from '@/lib/utils'

const statusVariant = { correct: 'success', wrong: 'danger', skipped: 'default' }

/**
 * One reviewed question. Fresh results already carry the question and grade;
 * a past attempt only has ids, so the record is fetched on demand.
 */
function ReviewItem({ index, item, fresh }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(Boolean(fresh))
  const [explain, setExplain] = useState(false)

  const doc = useQuery({
    queryKey: ['mocktest', 'document', item.document_id],
    queryFn: () => mocktestService.document(item.document_id),
    enabled: open && !fresh,
    staleTime: 60 * 60 * 1000,
    retry: 1,
  })
  const view = fresh
    ? { ...fresh, selected: item.selected, status: item.status }
    : doc.data && {
        question: doc.data.question,
        options: doc.data.options,
        correct_answer: doc.data.correct_answer,
        solution: doc.data.solution,
        selected: item.selected,
        status: item.status,
      }

  const explainer = useMutation({ mutationFn: () => mocktestService.explain(view.question) })

  return (
    <li>
      <Card>
        <CardContent className="space-y-3 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-800">{index + 1}.</span>
            <Badge variant={statusVariant[item.status]}>{t(`mocktest.status.${item.status}`)}</Badge>
            {item.chapter && <Badge variant="info">{item.chapter}</Badge>}
            {!view && !open && (
              <Button size="sm" variant="outline" className="ml-auto" onClick={() => setOpen(true)}>
                {t('mocktest.showQuestion')}
              </Button>
            )}
          </div>

          {open && !view && doc.isLoading && <p role="status" className="text-sm text-slate-500">{t('mocktest.loading')}</p>}
          {open && !view && doc.isError && (
            <p role="alert" className="flex items-center gap-2 text-sm text-rose-700">
              <TriangleAlert className="h-4 w-4" aria-hidden />
              {t(`mocktest.errors.${errorKey(doc.error)}`)}
              <Button size="sm" variant="outline" onClick={() => doc.refetch()}>{t('mocktest.retry')}</Button>
            </p>
          )}

          {view && (
            <>
              <p className="leading-relaxed text-slate-900">
                <MathText text={view.question} className="break-words" />
              </p>
              <OptionList
                name={`review-${item.document_id}`}
                label={t('mocktest.optionsLabel', { n: index + 1 })}
                options={view.options}
                selected={view.selected}
                correct={view.correct_answer}
                disabled
              />
              <p className="text-sm text-slate-700">
                {t('mocktest.yourAnswer')}:{' '}
                <span className="font-semibold">{view.selected || t('mocktest.notAnswered')}</span>
                {' · '}
                {t('mocktest.correctAnswer')}: <span className="font-semibold text-emerald-700">{view.correct_answer}</span>
              </p>
              <SolutionBlock solution={view.solution} />

              <div aria-live="polite">
                {!explain ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setExplain(true)
                      explainer.mutate()
                    }}
                  >
                    <Sparkles className="h-4 w-4" aria-hidden />
                    {t('mocktest.explain')}
                  </Button>
                ) : explainer.isPending ? (
                  <p role="status" className="text-sm text-slate-500">{t('mocktest.explainLoading')}</p>
                ) : explainer.isError ? (
                  <p role="alert" className="flex items-center gap-2 text-sm text-rose-700">
                    {t('mocktest.errors.explain')}
                    <Button size="sm" variant="outline" onClick={() => explainer.mutate()}>{t('mocktest.retry')}</Button>
                  </p>
                ) : (
                  <div className="rounded-xl border border-brand-100 bg-brand-50/50 px-3 py-2 text-sm text-slate-800">
                    <p className="mb-1 font-semibold">{t('mocktest.aiExplanation')}</p>
                    <p className="whitespace-pre-line break-words">{explainer.data?.answer || t('mocktest.noExplanation')}</p>
                    <p className="mt-2 text-xs text-slate-500">{t('mocktest.aiNote')}</p>
                  </div>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </li>
  )
}

/** Result of one finished attempt: summary, then a filterable question-by-question review. */
export default function AttemptResultPage() {
  useDocumentTitle('mocktest.resultTitle')
  const { t } = useTranslation()
  const { lang } = useLocale()
  const { id } = useParams()
  const last = useMockSessionStore((s) => s.lastResult)
  const isFresh = last?.id === id
  const saved = useMockAttempt(isFresh ? null : id)
  const [filter, setFilter] = useState('all')

  if (!isFresh && saved.isLoading) return <SkeletonList count={3} className="h-28" />
  if (!isFresh && (saved.isError || !saved.data)) {
    return (
      <Card>
        <CardContent className="space-y-3 py-6 text-center" role="alert">
          <p className="text-slate-700">{t('mocktest.errors.notFound')}</p>
          <Link to={ROUTES.tests}><Button variant="outline">{t('mocktest.backToList')}</Button></Link>
        </CardContent>
      </Card>
    )
  }

  const a = isFresh ? null : saved.data
  const summary = isFresh ? last.summary : { total: a.total, correct: a.correct, wrong: a.wrong, skipped: a.skipped, score: a.score, max_score: a.maxScore, percentage: a.percentage }
  const subject = isFresh ? last.config.subject : a.subject
  const mode = isFresh ? last.config.mode : a.mode
  const duration = isFresh ? last.durationSec : a.durationSec
  const negative = isFresh ? last.config.negativeMark : a.negativeMark
  const finishedAt = isFresh ? new Date().toISOString() : a.finishedAt

  // normalise to [{document_id, selected, status, chapter}] + optional fresh detail by id
  const qById = isFresh ? new Map(last.questions.map((q) => [q.document_id, q])) : null
  const items = isFresh
    ? last.items.map((g) => ({ document_id: g.document_id, selected: g.selected, status: g.status, chapter: qById.get(g.document_id)?.chapter }))
    : a.items
  const freshOf = (it) => {
    if (!isFresh) return null
    const g = last.items.find((x) => x.document_id === it.document_id)
    const q = qById.get(it.document_id)
    return { question: q.question, options: q.options, correct_answer: g.correct_answer, solution: g.solution }
  }

  const visible = filterReview(items, filter)
  const stats = [
    { k: 'correct', v: summary.correct, tone: 'text-emerald-700' },
    { k: 'wrong', v: summary.wrong, tone: 'text-rose-700' },
    { k: 'skipped', v: summary.skipped, tone: 'text-slate-600' },
  ]

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to={ROUTES.tests} className="inline-flex items-center gap-1 text-sm text-slate-600 hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {t('mocktest.backToList')}
      </Link>

      <Card className="shadow-md shadow-slate-900/5">
        <CardContent className="space-y-4 py-5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-slate-900">{t('mocktest.resultTitle')}</h1>
            <Badge variant="brand">{subject}</Badge>
            <Badge>{t(mode === 'exam' ? 'mocktest.exam' : 'mocktest.practice')}</Badge>
            <span className="text-sm text-slate-500">{formatDate(finishedAt, lang)}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-brand-50 px-4 py-3">
              <p className="text-xs text-slate-500">{t('mocktest.percentage')}</p>
              <p className="text-3xl font-semibold tabular-nums text-brand-800">{summary.percentage}%</p>
              <p className="text-xs text-slate-500">
                {t('mocktest.scoreOf', { score: summary.score, max: summary.max_score })}
              </p>
            </div>
            {stats.map((s) => (
              <div key={s.k} className="rounded-xl bg-slate-50 px-4 py-3">
                <p className="text-xs text-slate-500">{t(`mocktest.status.${s.k}`)}</p>
                <p className={cn('text-3xl font-semibold tabular-nums', s.tone)}>{s.v}</p>
              </div>
            ))}
          </div>
          <p className="text-sm text-slate-600">
            {t('mocktest.timeTaken')}: <span className="font-medium">{formatDuration(duration, lang)}</span>
            {mode === 'exam' && (
              <> · {t('mocktest.negativeMarking')}: <span className="font-medium">{negative || t('mocktest.noNegative')}</span></>
            )}
          </p>
        </CardContent>
      </Card>

      <section aria-labelledby="review-h" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="review-h" className="text-lg font-semibold text-slate-900">{t('mocktest.reviewTitle')}</h2>
          <div role="group" aria-label={t('mocktest.filter')} className="flex gap-2">
            {['all', 'wrong', 'skipped'].map((f) => (
              <Button key={f} size="sm" variant={filter === f ? 'secondary' : 'outline'} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {t(`mocktest.filters.${f}`)}
              </Button>
            ))}
          </div>
        </div>
        <div aria-live="polite" className="sr-only">{t('mocktest.showing', { count: visible.length })}</div>
        {visible.length === 0 ? (
          <p className="text-sm text-slate-500">{t('mocktest.nothingToShow')}</p>
        ) : (
          <ol className="space-y-3">
            {visible.map((it) => (
              <ReviewItem key={it.document_id} index={items.indexOf(it)} item={it} fresh={freshOf(it)} />
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}
