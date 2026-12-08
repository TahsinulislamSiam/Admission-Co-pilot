import { useEffect, useId, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'react-hot-toast'
import { Play, TriangleAlert } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/FormControls'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select'
import { SkeletonList } from '@/components/ui/Skeleton'
import { useCatalog } from '../hooks/useMocktest'
import { mocktestService, errorKey } from '@/services/mocktestService'
import { useMockSessionStore } from '@/store/mockSessionStore'
import { availableCount, chaptersFor, clampCount, defaultMinutes } from '../lib/mocktest'
import { cn } from '@/lib/utils'

const ALL = '__all__'
const PRESETS = [10, 20, 30, 50]

const fieldCls =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20'

/** Segmented radio group with native radios (keyboard + screen-reader friendly). */
function Segmented({ legend, name, value, onChange, options }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-slate-700">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              'cursor-pointer rounded-lg border px-3 py-2 text-sm transition-colors focus-within:ring-2 focus-within:ring-brand-500',
              value === o.value
                ? 'border-brand-600 bg-brand-50 font-medium text-brand-800'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            )}
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Test setup: subject → paper → chapters → count → mode, then build the question set. */
export function TestSetup() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const uid = useId()
  const { data: catalog, isLoading, isError, refetch } = useCatalog()
  const start = useMockSessionStore((s) => s.start)
  const hasRunning = useMockSessionStore((s) => Boolean(s.session))

  const [subject, setSubject] = useState('')
  const [paper, setPaper] = useState('')
  const [chapters, setChapters] = useState([]) // [] = all chapters
  const [preset, setPreset] = useState(20)
  const [custom, setCustom] = useState('')
  const [mode, setMode] = useState('exam')
  const [negativeMark, setNegativeMark] = useState(0.25)
  const [minutes, setMinutes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!subject && catalog?.subjects?.length) setSubject(catalog.subjects[0].subject)
  }, [catalog, subject])

  const subjectData = catalog?.subjects?.find((s) => s.subject === subject)
  const chapterList = useMemo(() => chaptersFor(catalog, subject, paper), [catalog, subject, paper])
  const available = availableCount(chapterList, chapters)
  const count = preset === 'custom' ? clampCount(custom, 0) : preset
  const timerMinutes = minutes === '' ? defaultMinutes(Math.min(count, available || count)) : clampCount(minutes, 1)

  const pickSubject = (v) => {
    setSubject(v)
    setPaper('')
    setChapters([])
  }
  const pickPaper = (v) => {
    setPaper(v === ALL ? '' : v)
    setChapters([])
  }
  const toggleChapter = (name) =>
    setChapters((cur) => (cur.includes(name) ? cur.filter((c) => c !== name) : [...cur, name]))

  const canStart = Boolean(subject) && count >= 1 && available > 0 && !busy

  const begin = async () => {
    if (!canStart) return
    setBusy(true)
    setError(null)
    try {
      const body = { subject, count, ...(paper ? { paper } : {}), ...(chapters.length ? { chapters } : {}) }
      const test = await mocktestService.buildTest(body)
      if (!test.questions?.length) throw { message: 'noQuestions' }
      if (test.count < count) {
        toast(t('mocktest.fewerAvailable', { got: test.count, wanted: count }), { icon: 'ℹ️', duration: 6000 })
      }
      const now = Date.now()
      start({
        config: {
          subject,
          paper,
          chapters,
          mode,
          requested: count,
          negativeMark: mode === 'exam' ? negativeMark : 0,
          minutes: timerMinutes,
        },
        questions: test.questions,
        startedAt: now,
        deadline: mode === 'exam' ? now + timerMinutes * 60_000 : null,
      })
      navigate('/app/tests/take')
    } catch (e) {
      setError(errorKey(e))
    } finally {
      setBusy(false)
    }
  }

  if (isLoading) return <SkeletonList count={1} className="h-64" />

  if (isError || !catalog?.subjects?.length) {
    return (
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 text-sm text-rose-800" role="alert">
          <TriangleAlert className="h-4 w-4" aria-hidden />
          <span className="flex-1">{t('mocktest.errors.catalog')}</span>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            {t('mocktest.retry')}
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="shadow-md shadow-slate-900/5">
      <CardContent className="space-y-5 py-5">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{t('mocktest.setupTitle')}</h2>
          {hasRunning && <p className="mt-1 text-sm text-amber-700">{t('mocktest.runningWarning')}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${uid}-subject`} className="mb-1.5 block text-sm font-medium text-slate-700">
              {t('mocktest.subject')}
            </label>
            <Select value={subject} onValueChange={pickSubject}>
              <SelectTrigger id={`${uid}-subject`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {catalog.subjects.map((s) => (
                  <SelectItem key={s.subject} value={s.subject}>
                    {s.subject} ({s.count})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label htmlFor={`${uid}-paper`} className="mb-1.5 block text-sm font-medium text-slate-700">
              {t('mocktest.paper')}
            </label>
            <Select value={paper || ALL} onValueChange={pickPaper}>
              <SelectTrigger id={`${uid}-paper`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t('mocktest.allPapers')}</SelectItem>
                {subjectData?.papers.map((p) => (
                  <SelectItem key={p.paper} value={p.paper}>
                    {p.paper} ({p.count})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-slate-700">{t('mocktest.chapters')}</legend>
          <label className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-800">
            <Checkbox
              checked={chapters.length === 0}
              onCheckedChange={() => setChapters([])}
              aria-label={t('mocktest.allChapters')}
            />
            {t('mocktest.allChapters')}
          </label>
          <div className="grid max-h-56 gap-1 overflow-y-auto rounded-lg border border-slate-200 p-2 sm:grid-cols-2">
            {chapterList.map((c) => (
              <label key={c.chapter} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-slate-50">
                <Checkbox checked={chapters.includes(c.chapter)} onCheckedChange={() => toggleChapter(c.chapter)} />
                <span className="min-w-0 flex-1 break-words">{c.chapter}</span>
                <span className="text-xs tabular-nums text-slate-400">{c.count}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Segmented
            legend={t('mocktest.questionCount')}
            name={`${uid}-count`}
            value={preset}
            onChange={setPreset}
            options={[...PRESETS.map((n) => ({ value: n, label: String(n) })), { value: 'custom', label: t('mocktest.custom') }]}
          />
          {preset === 'custom' && (
            <div>
              <label htmlFor={`${uid}-custom`} className="mb-1.5 block text-sm font-medium text-slate-700">
                {t('mocktest.customCount')}
              </label>
              <input
                id={`${uid}-custom`}
                type="number"
                min={1}
                max={100}
                inputMode="numeric"
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                className={fieldCls}
              />
            </div>
          )}
        </div>
        <p className="-mt-2 text-xs text-slate-500">
          {t('mocktest.availableHint', { count: available })}
          {count > available && available > 0 ? ` — ${t('mocktest.fewerHint', { count: available })}` : ''}
        </p>

        <Segmented
          legend={t('mocktest.mode')}
          name={`${uid}-mode`}
          value={mode}
          onChange={setMode}
          options={[
            { value: 'practice', label: t('mocktest.practice') },
            { value: 'exam', label: t('mocktest.exam') },
          ]}
        />
        <p className="-mt-2 text-xs text-slate-500">
          {mode === 'practice' ? t('mocktest.practiceHint') : t('mocktest.examHint')}
        </p>

        {mode === 'exam' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`${uid}-minutes`} className="mb-1.5 block text-sm font-medium text-slate-700">
                {t('mocktest.timerMinutes')}
              </label>
              <input
                id={`${uid}-minutes`}
                type="number"
                min={1}
                max={600}
                inputMode="numeric"
                value={minutes}
                placeholder={String(timerMinutes)}
                onChange={(e) => setMinutes(e.target.value)}
                className={fieldCls}
              />
            </div>
            <Segmented
              legend={t('mocktest.negativeMarking')}
              name={`${uid}-neg`}
              value={negativeMark}
              onChange={setNegativeMark}
              options={[
                { value: 0, label: t('mocktest.noNegative') },
                { value: 0.25, label: '0.25' },
              ]}
            />
          </div>
        )}

        {error && (
          <p role="alert" className="flex items-center gap-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
            <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden />
            {t(`mocktest.errors.${error}`)}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button size="lg" onClick={begin} disabled={!canStart} loading={busy}>
            {!busy && <Play className="h-4 w-4" aria-hidden />}
            {busy ? t('mocktest.preparing') : t('mocktest.startTest')}
          </Button>
          {busy && (
            <p role="status" className="text-sm text-slate-500">
              {t('mocktest.coldStartHint')}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
