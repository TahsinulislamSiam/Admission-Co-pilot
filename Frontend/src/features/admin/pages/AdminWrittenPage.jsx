import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import { FileText, PenLine, Check, Loader2, User } from 'lucide-react'
import { useAllWrittenSubmissions, useReviewWrittenSubmission } from '@/features/written/hooks/useWritten'
import { writtenService } from '@/services/writtenService'
import { Card, CardContent } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Input, Textarea, Field } from '@/components/ui/Input'
import { SkeletonList } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/common/EmptyState'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { formatDate } from '@/lib/utils'

/**
 * Admin review of uploaded answer sheets: open the PDF, then record marks and
 * feedback. Nothing here edits the student's file — only the review.
 */
export function AdminWrittenPage() {
  const { t, i18n } = useTranslation()
  useDocumentTitle(t('admin.written.title'))
  const { data: submissions = [], isLoading } = useAllWrittenSubmissions()
  const review = useReviewWrittenSubmission()

  const [draft, setDraft] = useState({}) // id -> { marksAwarded, feedback }

  const draftFor = (s) => ({
    marksAwarded: draft[s.id]?.marksAwarded ?? (s.marksAwarded ?? ''),
    feedback: draft[s.id]?.feedback ?? (s.feedback ?? ''),
  })

  const set = (id, key) => (e) => setDraft((d) => ({ ...d, [id]: { ...d[id], [key]: e.target.value } }))

  const save = (s) => {
    const { marksAwarded, feedback } = draftFor(s)
    review.mutate(
      { id: s.id, marksAwarded, feedback },
      {
        onSuccess: () => toast.success(t('admin.written.saved')),
        onError: (err) =>
          toast.error(t(`admin.written.errors.${err?.message}`, t('admin.written.errors.serverError'))),
      }
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <PenLine className="h-6 w-6 text-brand-600" />
          {t('admin.written.title')}
        </h1>
        <p className="mt-1 text-sm text-slate-500">{t('admin.written.subtitle')}</p>
      </div>

      {isLoading ? (
        <SkeletonList count={3} />
      ) : submissions.length === 0 ? (
        <Card>
          <EmptyState
            icon={FileText}
            title={t('admin.written.emptyTitle')}
            description={t('admin.written.emptyBody')}
          />
        </Card>
      ) : (
        <ul className="space-y-4">
          {submissions.map((s) => {
            const values = draftFor(s)
            const pending = review.isPending && review.variables?.id === s.id
            return (
              <li key={s.id}>
                <Card>
                  <CardContent className="space-y-4 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-800">{s.paper?.title}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <User className="h-3 w-3" />
                            {s.student?.nameEn || s.student?.name} · {s.student?.email}
                          </span>
                          <span>· {formatDate(s.createdAt, i18n.language)}</span>
                        </p>
                        {s.note && <p className="mt-1 text-xs italic text-slate-500">“{s.note}”</p>}
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={s.status === 'reviewed' ? 'success' : 'warning'}>
                          {s.status === 'reviewed' ? t('written.status.reviewed') : t('written.status.uploaded')}
                        </Badge>
                        <Button variant="outline" size="sm" onClick={() => writtenService.openFile(s.id)}>
                          <FileText className="h-3.5 w-3.5" />
                          {t('admin.written.openSheet')}
                        </Button>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-[120px_1fr_auto] sm:items-end">
                      <Field label={t('admin.written.marks')}>
                        <Input
                          type="number"
                          min="0"
                          max={s.maxMarks ?? undefined}
                          value={values.marksAwarded}
                          onChange={set(s.id, 'marksAwarded')}
                          placeholder={s.maxMarks ? `/ ${s.maxMarks}` : ''}
                        />
                      </Field>
                      <Field label={t('admin.written.feedback')}>
                        <Textarea
                          rows={2}
                          value={values.feedback}
                          onChange={set(s.id, 'feedback')}
                          placeholder={t('admin.written.feedbackPlaceholder')}
                        />
                      </Field>
                      <Button onClick={() => save(s)} disabled={pending} className="sm:mb-0.5">
                        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                        {t('admin.written.saveReview')}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export default AdminWrittenPage
