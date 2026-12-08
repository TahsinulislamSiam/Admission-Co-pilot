import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'react-hot-toast'
import { ChevronLeft, ChevronRight, Clock, Flag, CheckCircle2, XCircle, TriangleAlert } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Modal } from '@/components/ui/Modal'
import { MathText } from '../components/MathText'
import { OptionList, SolutionBlock } from '../components/OptionList'
import { mocktestService, errorKey } from '@/services/mocktestService'
import { useMockSessionStore } from '@/store/mockSessionStore'
import { buildAttemptPayload, paletteState, remainingSec, sessionCounts } from '../lib/mocktest'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ROUTES } from '@/routes/constants'
import { cn, formatClock } from '@/lib/utils'

const WARN_AT = [300, 60, 30, 10] // seconds left that are announced to screen readers

const paletteCls = {
  answered: 'border-brand-600 bg-brand-600 text-white',
  flagged: 'border-amber-400 bg-amber-100 text-amber-900',
  unanswered: 'border-slate-300 bg-white text-slate-700',
}

/** Running test: practice (instant feedback) or exam (timer, palette, flags). */
export default function TestTakePage() {
  useDocumentTitle('nav.mockTests')
  const { t } = useTranslation()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const session = useMockSessionStore((s) => s.session)
  const store = useMockSessionStore.getState

  const [now, setNow] = useState(() => Date.now())
  const [confirm, setConfirm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState(null)
  const [checking, setChecking] = useState(false)
  const [checkError, setCheckError] = useState(null)
  const [announce, setAnnounce] = useState('')
  const submittedRef = useRef(false)
  const warnedRef = useRef(new Set())

  const exam = session?.config.mode === 'exam'
  const left = exam && session?.deadline ? remainingSec(session.deadline, now) : null

  const submit = useCallback(
    async (auto = false) => {
      const s = store().session
      if (!s || submittedRef.current) return
      submittedRef.current = true
      setSubmitting(true)
      setSubmitError(null)
      try {
        const res = await mocktestService.saveAttempt(buildAttemptPayload(s))
        store().finish({
          id: res.id,
          summary: res.summary,
          items: res.items,
          questions: s.questions,
          config: s.config,
          durationSec: Math.round((Date.now() - s.startedAt) / 1000),
        })
        qc.invalidateQueries({ queryKey: ['mocktest', 'attempts'] })
        toast.success(t(auto ? 'mocktest.autoSubmitted' : 'mocktest.submitted'))
        navigate(`/app/tests/attempts/${res.id}`, { replace: true })
      } catch (e) {
        submittedRef.current = false
        setSubmitError(errorKey(e))
        setConfirm(false)
      } finally {
        setSubmitting(false)
      }
    },
    [navigate, qc, store, t]
  )

  // countdown tick (from an absolute deadline, so refresh/background tabs stay correct)
  useEffect(() => {
    if (!exam) return undefined
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [exam])

  useEffect(() => {
    if (left === null) return
    if (left === 0) {
      submit(true)
      return
    }
    for (const w of WARN_AT) {
      if (left <= w && !warnedRef.current.has(w)) {
        warnedRef.current.add(w)
        setAnnounce(t('mocktest.timeWarning', { time: formatClock(left) }))
      }
    }
  }, [left, submit, t])

  // warn before a browser refresh/close while a test is running
  useEffect(() => {
    if (!session) return undefined
    const h = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [session])

  if (!session) return <Navigate to={ROUTES.tests} replace />

  const { questions, config, answers, flags, graded } = session
  const i = Math.min(session.current, questions.length - 1)
  const q = questions[i]
  const selected = answers[q.document_id]
  const result = graded[q.document_id]
  const counts = sessionCounts(session)
  const nQ = String(i + 1)

  const check = async () => {
    if (!selected || checking) return
    setChecking(true)
    setCheckError(null)
    try {
      const res = await mocktestService.grade({
        answers: [{ document_id: q.document_id, selected }],
        negative_mark: 0,
      })
      store().setGraded(q.document_id, res.items[0])
    } catch (e) {
      setCheckError(errorKey(e))
    } finally {
      setChecking(false)
    }
  }

  const lowTime = left !== null && left <= 60

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            {config.subject} · {t(config.mode === 'exam' ? 'mocktest.exam' : 'mocktest.practice')}
          </h1>
          <p className="text-sm text-slate-500">{t('mocktest.questionOf', { current: i + 1, total: questions.length })}</p>
        </div>
        <div className="flex items-center gap-3">
          {exam && (
            <div
              role="timer"
              aria-label={t('mocktest.timeLeft')}
              className={cn(
                'flex items-center gap-2 rounded-xl border px-3 py-2 font-mono text-lg tabular-nums',
                lowTime ? 'border-rose-300 bg-rose-50 text-rose-700' : 'border-slate-200 bg-white text-slate-800'
              )}
            >
              <Clock className="h-4 w-4" aria-hidden />
              {formatClock(left ?? 0)}
            </div>
          )}
          <Button onClick={() => setConfirm(true)} disabled={submitting}>
            {t(exam ? 'mocktest.submit' : 'mocktest.finish')}
          </Button>
        </div>
      </div>

      <div className="sr-only" aria-live="assertive">
        {announce}
      </div>

      {submitError && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <TriangleAlert className="h-4 w-4" aria-hidden />
          <span className="flex-1">{t(`mocktest.errors.${submitError}`)}</span>
          <Button size="sm" variant="outline" onClick={() => submit(false)}>
            {t('mocktest.retry')}
          </Button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_16rem]">
        <Card>
          <CardContent className="space-y-4 py-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="info">{q.chapter}</Badge>
              {q.paper && <Badge>{q.paper}</Badge>}
              {flags[q.document_id] && <Badge variant="warning">{t('mocktest.flagged')}</Badge>}
            </div>

            <p className="font-medium leading-relaxed text-slate-900">
              <span className="mr-1">{nQ}.</span>
              <MathText text={q.question} className="break-words" />
            </p>

            <OptionList
              name={`q-${q.document_id}`}
              label={t('mocktest.optionsLabel', { n: i + 1 })}
              options={q.options}
              selected={selected}
              correct={result?.correct_answer}
              disabled={Boolean(result)}
              onSelect={(k) => store().answer(q.document_id, k)}
            />

            {/* practice: instant feedback via a single-answer grade */}
            {!exam && (
              <div className="space-y-3" aria-live="polite">
                {!result && (
                  <div className="flex flex-wrap items-center gap-3">
                    <Button onClick={check} disabled={!selected} loading={checking}>
                      {t('mocktest.checkAnswer')}
                    </Button>
                    {checking && <span className="text-sm text-slate-500">{t('mocktest.coldStartHint')}</span>}
                    {checkError && (
                      <span role="alert" className="text-sm text-rose-700">
                        {t(`mocktest.errors.${checkError}`)}
                      </span>
                    )}
                  </div>
                )}
                {result && (
                  <>
                    <p
                      className={cn(
                        'flex items-center gap-2 font-medium',
                        result.status === 'correct' ? 'text-emerald-700' : 'text-rose-700'
                      )}
                    >
                      {result.status === 'correct' ? (
                        <CheckCircle2 className="h-5 w-5" aria-hidden />
                      ) : (
                        <XCircle className="h-5 w-5" aria-hidden />
                      )}
                      {result.status === 'correct'
                        ? t('mocktest.correct')
                        : t('mocktest.wrongWith', { answer: result.correct_answer })}
                    </p>
                    <SolutionBlock solution={result.solution} />
                  </>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
              <Button variant="outline" onClick={() => store().goto(i - 1)} disabled={i === 0}>
                <ChevronLeft className="h-4 w-4" aria-hidden />
                {t('mocktest.previous')}
              </Button>
              <div className="flex items-center gap-2">
                {exam && selected && (
                  <Button variant="ghost" onClick={() => store().clearAnswer(q.document_id)}>
                    {t('mocktest.clear')}
                  </Button>
                )}
                {exam && (
                  <Button
                    variant={flags[q.document_id] ? 'secondary' : 'ghost'}
                    aria-pressed={Boolean(flags[q.document_id])}
                    onClick={() => store().toggleFlag(q.document_id)}
                  >
                    <Flag className="h-4 w-4" aria-hidden />
                    {t(flags[q.document_id] ? 'mocktest.unflag' : 'mocktest.flag')}
                  </Button>
                )}
              </div>
              <Button variant="outline" onClick={() => store().goto(i + 1)} disabled={i === questions.length - 1}>
                {t('mocktest.next')}
                <ChevronRight className="h-4 w-4" aria-hidden />
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardContent className="space-y-3 py-4">
            <h2 className="text-sm font-semibold text-slate-800">{t('mocktest.palette')}</h2>
            <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8 lg:grid-cols-5">
              {questions.map((x, idx) => {
                const st = paletteState(session, idx)
                return (
                  <button
                    key={x.document_id}
                    type="button"
                    onClick={() => store().goto(idx)}
                    aria-current={idx === i ? 'true' : undefined}
                    aria-label={t('mocktest.paletteItem', { n: idx + 1, state: t(`mocktest.state.${st}`) })}
                    className={cn(
                      'h-9 rounded-lg border text-sm font-medium tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                      paletteCls[st],
                      idx === i && 'ring-2 ring-slate-900 ring-offset-1'
                    )}
                  >
                    {idx + 1}
                  </button>
                )
              })}
            </div>
            <ul className="space-y-1 text-xs text-slate-600">
              <li className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-brand-600" />{t('mocktest.state.answered')}: {counts.answered}</li>
              <li className="flex items-center gap-2"><span className="h-3 w-3 rounded border border-slate-300 bg-white" />{t('mocktest.state.unanswered')}: {counts.unanswered}</li>
              {exam && (
                <li className="flex items-center gap-2"><span className="h-3 w-3 rounded border border-amber-400 bg-amber-100" />{t('mocktest.state.flagged')}: {counts.flagged}</li>
              )}
            </ul>
            <Link
              to={ROUTES.tests}
              className="block text-xs text-slate-500 hover:underline"
              onClick={(e) => {
                if (!window.confirm(t('mocktest.leaveWarning'))) e.preventDefault()
              }}
            >
              {t('mocktest.backToList')}
            </Link>
          </CardContent>
        </Card>
      </div>

      <Modal
        open={confirm}
        onOpenChange={setConfirm}
        title={t('mocktest.confirmTitle')}
        description={t('mocktest.confirmBody', counts)}
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirm(false)} disabled={submitting}>
              {t('mocktest.keepGoing')}
            </Button>
            <Button onClick={() => submit(false)} loading={submitting}>
              {t('mocktest.confirmSubmit')}
            </Button>
          </>
        }
      >
        <ul className="space-y-1 text-sm text-slate-700">
          <li>{t('mocktest.state.answered')}: {counts.answered}</li>
          <li>{t('mocktest.state.unanswered')}: {counts.unanswered}</li>
          {exam && <li>{t('mocktest.state.flagged')}: {counts.flagged}</li>}
        </ul>
      </Modal>
    </div>
  )
}
