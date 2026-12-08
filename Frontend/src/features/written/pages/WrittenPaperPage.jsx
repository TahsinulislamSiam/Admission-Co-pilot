import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import {
  ArrowLeft,
  ClipboardList,
  Clock,
  FileText,
  FileUp,
  Loader2,
  Trash2,
  Upload,
  CheckCircle2,
  PenLine,
  Download,
} from 'lucide-react'
import {
  useDeleteWrittenSubmission,
  useUploadWrittenAnswer,
  useWrittenPaper,
} from '../hooks/useWritten'
import { writtenService } from '@/services/writtenService'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Input, Label, Field } from '@/components/ui/Input'
import { PageLoader } from '@/components/common/Loader'
import { EmptyState } from '@/components/common/EmptyState'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ROUTES } from '@/routes/constants'
import { formatDate } from '@/lib/utils'

/** 8 MB matches the server cap; refuse oversized scans before uploading. */
const MAX_PDF_BYTES = 8 * 1024 * 1024

/**
 * One written paper: the questions to answer on paper, and the upload box for the
 * scanned answer sheet. Writing happens on paper — this page only collects the PDF.
 */
export function WrittenPaperPage() {
  const { id } = useParams()
  const { t, i18n } = useTranslation()
  useDocumentTitle(t('written.title'))
  const { data: paper, isLoading } = useWrittenPaper(id)
  const upload = useUploadWrittenAnswer()
  const remove = useDeleteWrittenSubmission()

  const fileInput = useRef(null)
  const [file, setFile] = useState(null)
  const [note, setNote] = useState('')

  if (isLoading) return <PageLoader />
  if (!paper)
    return (
      <EmptyState
        icon={ClipboardList}
        title={t('written.notFoundTitle')}
        description={t('written.notFoundBody')}
      />
    )

  const submission = paper.submission
  const pickFile = (selected) => {
    if (!selected) return setFile(null)
    const isPdf = selected.type === 'application/pdf' || /\.pdf$/i.test(selected.name)
    if (!isPdf) {
      toast.error(t('written.errors.notAPdf'))
      return
    }
    if (selected.size > MAX_PDF_BYTES) {
      toast.error(t('written.errors.fileTooLarge'))
      return
    }
    setFile(selected)
  }

  const submit = () => {
    if (!file) return toast.error(t('written.errors.fileRequired'))
    upload.mutate(
      { paperId: paper.id, file, note },
      {
        onSuccess: () => {
          toast.success(t('written.uploaded'))
          setFile(null)
          setNote('')
          if (fileInput.current) fileInput.current.value = ''
        },
        onError: (err) => toast.error(t(`written.errors.${err?.message}`, t('written.errors.serverError'))),
      }
    )
  }

  return (
    <div className="mx-auto max-w-4xl">
      <Link
        to={ROUTES.writtenExams}
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('written.backToList')}
      </Link>

      <Card className="mb-6">
        <CardContent className="py-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="flex items-center gap-2 text-xl font-semibold text-slate-900">
                <PenLine className="h-5 w-5 text-brand-600" />
                {paper.title}
              </h1>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
                <span>{t('written.questions', { count: paper.questionCount })}</span>
                <span>{t('written.marks', { count: paper.totalMarks })}</span>
                {paper.durationMin ? (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-4 w-4 text-brand-600" />
                    {t('written.minutes', { count: paper.durationMin })}
                  </span>
                ) : null}
              </div>
            </div>
            {submission && (
              <Badge variant={submission.status === 'reviewed' ? 'success' : 'brand'}>
                {submission.status === 'reviewed' ? t('written.status.reviewed') : t('written.status.uploaded')}
              </Badge>
            )}
          </div>
          {paper.instructions && (
            <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-sm leading-relaxed text-slate-600">
              {paper.instructions}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Questions to answer on paper */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>{t('written.questionsTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {(paper.questions ?? []).map((q) => (
            <div key={q.id} className="rounded-lg border border-slate-200 p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-medium text-slate-800">
                  <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">
                    {q.position}
                  </span>
                  {q.prompt}
                </p>
                <Badge variant="outline">{t('written.questionMarks', { count: q.marks })}</Badge>
              </div>
              {q.guidance && <p className="mt-2 pl-8 text-xs leading-relaxed text-slate-500">{q.guidance}</p>}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Upload the scanned sheet */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileUp className="h-4 w-4 text-brand-600" />
            {t('written.uploadTitle')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {submission && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-emerald-50/70 px-3 py-2.5">
              <p className="flex items-center gap-2 text-sm text-emerald-800">
                <FileText className="h-4 w-4" />
                <span className="font-medium">{submission.fileName}</span>
                <span className="text-xs text-emerald-700">
                  {t('written.submittedOn', { date: formatDate(submission.updatedAt, i18n.language) })}
                </span>
              </p>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => writtenService.openFile(submission.id)}>
                  <Download className="h-3.5 w-3.5" />
                  {t('written.viewSheet')}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  loading={remove.isPending}
                  onClick={() =>
                    remove.mutate(submission.id, {
                      onSuccess: () => toast.success(t('written.withdrawn')),
                      onError: () => toast.error(t('written.errors.serverError')),
                    })
                  }
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t('written.withdraw')}
                </Button>
              </div>
            </div>
          )}

          {submission?.status === 'reviewed' && (
            <div className="rounded-lg border border-emerald-200 bg-white p-3">
              <p className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4" />
                {t('written.reviewedMarks', {
                  marks: submission.marksAwarded ?? '—',
                  total: submission.maxMarks ?? paper.totalMarks,
                })}
              </p>
              {submission.feedback && (
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{submission.feedback}</p>
              )}
            </div>
          )}

          <Field>
            <Label htmlFor="written-file">{t('written.chooseFile')}</Label>
            <Input
              id="written-file"
              ref={fileInput}
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
            />
            <p className="mt-1 text-xs text-slate-500">{t('written.fileHint')}</p>
          </Field>

          <Field>
            <Label htmlFor="written-note">{t('written.noteLabel')}</Label>
            <Input
              id="written-note"
              value={note}
              maxLength={200}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t('written.notePlaceholder')}
            />
          </Field>

          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={submit} loading={upload.isPending} disabled={!file}>
              {upload.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {submission ? t('written.replaceSheet') : t('written.uploadSheet')}
            </Button>
            {file && (
              <span className="text-xs text-slate-500">
                {file.name} · {(file.size / 1024).toFixed(0)} KB
              </span>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default WrittenPaperPage
