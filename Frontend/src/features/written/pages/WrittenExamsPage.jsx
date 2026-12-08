import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { PenLine, FileUp, Clock, CheckCircle2, ClipboardList, ArrowRight } from 'lucide-react'
import { useWrittenPapers } from '../hooks/useWritten'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { SkeletonList } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/common/EmptyState'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ROUTES, route } from '@/routes/constants'

/**
 * Written exam section: the practice papers. A student opens a paper, reads the
 * written questions, writes the answers by hand and uploads one scanned PDF.
 */
export function WrittenExamsPage() {
  const { t } = useTranslation()
  useDocumentTitle(t('written.title'))
  const { data: papers = [], isLoading } = useWrittenPapers()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <PenLine className="h-6 w-6 text-brand-600" />
          {t('written.title')}
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500">{t('written.subtitle')}</p>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-start gap-3 p-4">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
            <FileUp className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-700">{t('written.how.title')}</p>
            <ol className="mt-1 list-inside list-decimal space-y-0.5 text-xs leading-relaxed text-slate-500">
              <li>{t('written.how.step1')}</li>
              <li>{t('written.how.step2')}</li>
              <li>{t('written.how.step3')}</li>
            </ol>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <SkeletonList count={3} />
      ) : papers.length === 0 ? (
        <Card>
          <EmptyState
            icon={ClipboardList}
            title={t('written.emptyTitle')}
            description={t('written.emptyBody')}
          />
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {papers.map((p) => (
            <li key={p.id}>
              <Link to={route(ROUTES.writtenPaper, { id: p.id })} className="block h-full">
                <Card className="h-full shadow-md shadow-slate-900/5 transition-shadow hover:shadow-card-hover">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-3">
                      <CardTitle className="flex items-start gap-2 text-base">
                        <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                        <span>{p.title}</span>
                      </CardTitle>
                      {p.submission ? (
                        <Badge variant={p.submission.status === 'reviewed' ? 'success' : 'brand'}>
                          {p.submission.status === 'reviewed'
                            ? t('written.status.reviewed')
                            : t('written.status.uploaded')}
                        </Badge>
                      ) : (
                        <Badge variant="default">{t('written.status.notSubmitted')}</Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 pt-0">
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span>{t('written.questions', { count: p.questionCount })}</span>
                      <span>{t('written.marks', { count: p.totalMarks })}</span>
                      {p.durationMin ? (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {t('written.minutes', { count: p.durationMin })}
                        </span>
                      ) : null}
                    </div>

                    {p.submission?.status === 'reviewed' && (
                      <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {t('written.reviewedMarks', {
                          marks: p.submission.marksAwarded ?? '—',
                          total: p.submission.maxMarks ?? p.totalMarks,
                        })}
                      </p>
                    )}

                    <span className="inline-flex items-center gap-1 text-sm font-medium text-brand-700">
                      {p.submission ? t('written.openPaper') : t('written.startPaper')}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </CardContent>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default WrittenExamsPage
