import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { FileStack, ListChecks, Trophy, ChevronRight, Target, PlayCircle } from 'lucide-react'
import { useMockAttempts } from '../hooks/useMocktest'
import { TestSetup } from '../components/TestSetup'
import { Card, CardContent } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { SkeletonList } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/common/EmptyState'
import { useMockSessionStore } from '@/store/mockSessionStore'
import { useLocale } from '@/hooks/useLocale'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { formatDate } from '@/lib/utils'

/** Mock tests: real stats, test setup, weak chapters and attempt history. */
export default function TestListPage() {
  useDocumentTitle('nav.mockTests')
  const { t } = useTranslation()
  const { lang } = useLocale()
  const { data, isLoading, isError, refetch } = useMockAttempts()
  const hasRunning = useMockSessionStore((s) => Boolean(s.session))

  const stats = data?.stats
  const attempts = data?.attempts ?? []
  const weak = data?.weakChapters ?? []

  const cards = [
    { icon: FileStack, label: t('tests.title'), value: stats?.tests ?? 0, tone: 'bg-sky-100 text-sky-800' },
    { icon: ListChecks, label: t('tests.attempts'), value: stats?.attempts ?? 0, tone: 'bg-brand-50 text-brand-700' },
    {
      icon: Trophy,
      label: t('tests.bestScore'),
      value: stats?.bestPercentage == null ? '—' : `${stats.bestPercentage}%`,
      tone: 'bg-accent-100 text-accent-800',
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-600 text-white shadow-sm">
          <FileStack className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{t('tests.title')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('tests.subtitle')}</p>
        </div>
      </div>

      {hasRunning && (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="flex flex-wrap items-center gap-3 py-3 text-sm text-amber-900">
            <PlayCircle className="h-5 w-5" aria-hidden />
            <span className="flex-1">{t('mocktest.unfinished')}</span>
            <Link to="/app/tests/take">
              <Button size="sm">{t('tests.resume')}</Button>
            </Link>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map(({ icon: Icon, label, value, tone }) => (
          <Card key={label} className="shadow-md shadow-slate-900/5">
            <CardContent className="flex items-center gap-4 py-4">
              <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${tone}`}>
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs text-slate-500">{label}</p>
                <p className="mt-0.5 text-2xl font-semibold tabular-nums text-slate-900">{isLoading ? '…' : value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <TestSetup />

      {weak.length > 0 && (
        <Card className="shadow-md shadow-slate-900/5">
          <CardContent className="space-y-3 py-5">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <Target className="h-5 w-5 text-rose-600" aria-hidden />
              {t('mocktest.weakTitle')}
            </h2>
            <p className="text-sm text-slate-500">{t('mocktest.weakHint')}</p>
            <ul className="divide-y divide-slate-100">
              {weak.map((w) => (
                <li key={`${w.subject}-${w.chapter}`} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                  <span className="min-w-0 flex-1 break-words font-medium text-slate-800">{w.chapter}</span>
                  <Badge>{w.subject}</Badge>
                  <span className="tabular-nums text-slate-500">
                    {w.correct}/{w.total}
                  </span>
                  <Badge variant={w.accuracy < 40 ? 'danger' : 'warning'}>{w.accuracy}%</Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <section aria-labelledby="history-h" className="space-y-3">
        <h2 id="history-h" className="text-lg font-semibold text-slate-900">{t('mocktest.historyTitle')}</h2>
        {isLoading ? (
          <SkeletonList count={3} className="h-16" />
        ) : isError ? (
          <Card>
            <CardContent className="flex flex-wrap items-center gap-3 text-sm text-rose-800" role="alert">
              <span className="flex-1">{t('mocktest.errors.history')}</span>
              <Button size="sm" variant="outline" onClick={() => refetch()}>{t('mocktest.retry')}</Button>
            </CardContent>
          </Card>
        ) : attempts.length === 0 ? (
          <Card className="shadow-md shadow-slate-900/5">
            <EmptyState icon={FileStack} title={t('mocktest.emptyTitle')} description={t('mocktest.emptyDesc')} />
          </Card>
        ) : (
          <ul className="space-y-2">
            {attempts.map((a) => (
              <li key={a.id}>
                <Link
                  to={`/app/tests/attempts/${a.id}`}
                  className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-card transition hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-900">
                      {a.subject}
                      {a.paper ? ` · ${a.paper}` : ''}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {a.chapters.length ? a.chapters.join('، ') : t('mocktest.allChapters')}
                    </p>
                  </div>
                  <Badge>{t(a.mode === 'exam' ? 'mocktest.exam' : 'mocktest.practice')}</Badge>
                  <span className="text-xs text-slate-500">{formatDate(a.finishedAt, lang)}</span>
                  <span className="text-sm tabular-nums text-slate-600">
                    {a.correct}/{a.total}
                  </span>
                  <Badge variant={a.percentage >= 60 ? 'success' : a.percentage >= 40 ? 'warning' : 'danger'}>
                    {a.percentage}%
                  </Badge>
                  <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
