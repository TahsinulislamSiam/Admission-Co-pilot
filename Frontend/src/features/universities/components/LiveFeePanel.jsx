import { useTranslation } from 'react-i18next'
import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  ExternalLink,
  Info,
  Loader2,
  RefreshCw,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/Table'
import { useLocale } from '@/hooks/useLocale'
import { usePrivateLiveFee } from '../hooks/useUniversities'
import { formatBDT } from '@/lib/utils'

/** "2 hours ago" in the active language, without pulling in a date library. */
function timeAgo(iso, lang) {
  if (!iso) return null
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return null
  const seconds = Math.round((then - Date.now()) / 1000)
  const rtf = new Intl.RelativeTimeFormat(lang === 'bn' ? 'bn' : 'en', { numeric: 'auto' })
  const units = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['day', 86_400],
    ['hour', 3_600],
    ['minute', 60],
  ]
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit)
  }
  return rtf.format(seconds, 'second')
}

const amount = (n) => (n == null ? '—' : formatBDT(n))

/**
 * Live fee check panel.
 *
 * Shows the figures read from the university's own published fee page, when they
 * were read, and a link to that page. When the page cannot be read the panel says
 * so plainly and points at the stored estimate instead of inventing a number.
 */
export default function LiveFeePanel({ uniId }) {
  const { t } = useTranslation()
  const { lang } = useLocale()
  const { data, isLoading, isError, isFetching, refetch } = usePrivateLiveFee(uniId)

  const status = isError ? 'unavailable' : data?.status
  const programs = data?.programs ?? []
  const checked = timeAgo(data?.checkedAt, lang)

  // Unknown university id (a record added by an admin) or a failed request: the
  // stored estimate above already covers it, so show no panel at all.
  if (isError && !data) return null

  const badge = {
    live: { className: 'bg-emerald-50 text-emerald-700', icon: BadgeCheck, label: t('universities.live.status.live') },
    partial: {
      className: 'bg-amber-50 text-amber-700',
      icon: Info,
      label: t('universities.live.status.partial'),
    },
    stale: { className: 'bg-amber-50 text-amber-700', icon: AlertTriangle, label: t('universities.live.status.stale') },
    manual: { className: 'bg-slate-100 text-slate-600', icon: Info, label: t('universities.live.status.manual') },
    empty: { className: 'bg-amber-50 text-amber-700', icon: AlertTriangle, label: t('universities.live.status.empty') },
    unavailable: {
      className: 'bg-rose-50 text-rose-700',
      icon: AlertTriangle,
      label: t('universities.live.status.unavailable'),
    },
  }[status] ?? null

  const showTable = programs.length > 0
  const hasTotals = programs.some((p) => p.total != null)

  return (
    <Card className="mt-6">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-brand-600" />
            {t('universities.live.title')}
          </CardTitle>
          <div className="flex items-center gap-2">
            {badge && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${badge.className}`}
              >
                <badge.icon className="h-3 w-3" />
                {badge.label}
              </span>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
              aria-label={t('universities.live.refresh')}
            >
              {isFetching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          {isLoading
            ? t('universities.live.checking')
            : checked
              ? t('universities.live.checkedAt', { time: checked })
              : t('universities.live.neverChecked')}
          {data?.via === 'reader' && !isLoading ? ` · ${t('universities.live.viaReader')}` : ''}
        </p>
      </CardHeader>

      <CardContent className="p-0">
        {isLoading ? (
          <div className="flex items-center justify-center py-8 text-sm text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {t('universities.live.checking')}
          </div>
        ) : showTable ? (
          <div className="overflow-x-auto">
            <Table className="min-w-full border-0">
              <THead>
                <TR className="hover:bg-transparent">
                  <TH>{t('universities.live.program')}</TH>
                  <TH className="text-right">{t('universities.live.perCredit')}</TH>
                  {hasTotals && <TH className="text-right">{t('universities.live.total')}</TH>}
                </TR>
              </THead>
              <TBody>
                {programs.map((p) => (
                  <TR key={p.name}>
                    <TD>
                      <span className="font-medium text-slate-800">{p.name}</span>
                      {p.credits ? (
                        <span className="ml-2 text-xs text-slate-500">
                          {t('universities.live.credits', { count: p.credits })}
                        </span>
                      ) : null}
                    </TD>
                    <TD className="text-right font-semibold text-slate-900">{amount(p.perCredit)}</TD>
                    {hasTotals && <TD className="text-right text-slate-800">{amount(p.total)}</TD>}
                  </TR>
                ))}
              </TBody>
            </Table>
          </div>
        ) : (
          <p className="px-5 py-6 text-sm leading-relaxed text-slate-600">
            {data?.note || t('universities.live.fallback')}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3">
          <p className="max-w-xl text-xs leading-relaxed text-slate-500">
            {data?.note && showTable ? data.note : t('universities.live.disclaimer')}
          </p>
          {data?.sourceUrl && (
            <a
              href={data.sourceUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
            >
              {t('universities.live.source')}
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
