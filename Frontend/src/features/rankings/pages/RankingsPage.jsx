import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Trophy, Info, ExternalLink, MapPin, Medal, TrendingUp, Globe2, RefreshCw } from 'lucide-react'
import { useQsRankings, useRankings } from '../hooks/useRankings'
import { Card, CardContent } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/Table'
import { SkeletonList } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/common/EmptyState'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useLocale } from '@/hooks/useLocale'

const CATEGORIES = ['all', 'public', 'private']

/** "2 hours ago" in the active language. */
function timeAgo(iso, lang) {
  if (!iso) return null
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return null
  const seconds = Math.round((then - Date.now()) / 1000)
  const rtf = new Intl.RelativeTimeFormat(lang === 'bn' ? 'bn' : 'en', { numeric: 'auto' })
  for (const [unit, size] of [
    ['day', 86_400],
    ['hour', 3_600],
    ['minute', 60],
  ]) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit)
  }
  return rtf.format(seconds, 'second')
}

/**
 * University rankings for Bangladesh.
 *
 * The list is the QS World University Rankings slice for the country, read from
 * QS's own published data by the server and refreshed automatically. The `rank`
 * column is the position inside Bangladesh, the `world` column is the QS band
 * ("=600", "711-720", "1401+"). If QS cannot be reached the page falls back to
 * whatever an admin has stored, and says so.
 */
export function RankingsPage() {
  const { t } = useTranslation()
  const { lang } = useLocale()
  const [category, setCategory] = useState('all')

  useDocumentTitle(t('rankings.title'))
  const { data: qs, isLoading: qsLoading } = useQsRankings()
  const { data: stored = [], isLoading: storedLoading } = useRankings(category)

  const qsRows = qs?.results ?? []
  const usingQs = qsRows.length > 0

  const visible = useMemo(() => {
    if (usingQs) {
      return qsRows.filter((r) => category === 'all' || r.category === category)
    }
    return [...stored].sort(
      (a, b) =>
        a.nationalRank - b.nationalRank ||
        a.category.localeCompare(b.category) ||
        a.university.localeCompare(b.university)
    )
  }, [usingQs, qsRows, stored, category])

  const isLoading = usingQs ? qsLoading : storedLoading
  const checked = usingQs ? timeAgo(qs?.checkedAt, lang) : null
  const year = usingQs ? qs?.edition : (visible.find((r) => r.year)?.year ?? null)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <Trophy className="h-6 w-6 text-brand-600" />
          {t('rankings.title')}
        </h1>
        <p className="mt-1 text-sm text-slate-500">{t('rankings.subtitle')}</p>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-start gap-3 p-4">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
            {usingQs ? <Globe2 className="h-4 w-4" /> : <Info className="h-4 w-4" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-700">
              {usingQs ? t('rankings.qs.sourceTitle', { label: qs?.label }) : t('rankings.noticeTitle')}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
              {usingQs ? t('rankings.qs.sourceBody') : t('rankings.noticeBody')}
            </p>
            {usingQs && (
              <p className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                {checked && (
                  <span className="inline-flex items-center gap-1">
                    <RefreshCw className="h-3 w-3" />
                    {t('rankings.qs.checkedAt', { time: checked })}
                  </span>
                )}
                <a
                  href={qs?.sourceUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline"
                >
                  {t('rankings.qs.open')}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </p>
            )}
          </div>
          {year && <Badge variant="brand">{t('rankings.year', { year })}</Badge>}
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <Button
            key={c}
            type="button"
            size="sm"
            variant={category === c ? 'default' : 'outline'}
            className="rounded-full"
            onClick={() => setCategory(c)}
          >
            {t(`rankings.category.${c}`)}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <SkeletonList count={2} />
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={Trophy}
            title={t('rankings.emptyTitle')}
            description={t('rankings.emptyBody')}
          />
        </Card>
      ) : (
        <Table>
          <THead>
            <TR>
              <TH className="w-16">{t('rankings.columns.rank')}</TH>
              <TH>{t('rankings.columns.university')}</TH>
              <TH>{t('rankings.columns.type')}</TH>
              <TH>{t('rankings.columns.city')}</TH>
              <TH>{t('rankings.columns.world')}</TH>
              <TH>{t('rankings.columns.score')}</TH>
              <TH>{t('rankings.columns.source')}</TH>
            </TR>
          </THead>
          <TBody>
            {visible.map((r) => (
              <TR key={r.id}>
                <TD>
                  <span
                    className={
                      r.nationalRank <= 3
                        ? 'inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-50 font-bold text-amber-700 tabular-nums'
                        : 'inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 font-semibold text-slate-600 tabular-nums'
                    }
                  >
                    {r.nationalRank}
                  </span>
                </TD>
                <TD>
                  <p className="font-medium text-slate-800">{r.university}</p>
                  <p className="text-xs text-slate-400">
                    {r.shortName || t('rankings.noShortName')}
                  </p>
                </TD>
                <TD>
                  {r.category ? (
                    <Badge variant={r.category === 'public' ? 'brand' : 'purple'}>
                      {t(`rankings.category.${r.category}`)}
                    </Badge>
                  ) : (
                    <span className="text-xs text-slate-300">—</span>
                  )}
                </TD>
                <TD>
                  {r.city ? (
                    <span className="flex items-center gap-1 text-xs text-slate-500">
                      <MapPin className="h-3.5 w-3.5" />
                      {r.city}
                    </span>
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                </TD>
                <TD>
                  {r.qsBand ? (
                    <span className="flex items-center gap-1 text-xs font-medium text-slate-600">
                      <TrendingUp className="h-3.5 w-3.5 text-brand-600" />
                      {t('rankings.qs.worldBand', { band: r.qsBand })}
                    </span>
                  ) : r.worldRank ? (
                    <span className="flex items-center gap-1 text-xs font-medium text-slate-600">
                      <TrendingUp className="h-3.5 w-3.5 text-brand-600" />
                      {t('rankings.worldRank', { rank: r.worldRank })}
                    </span>
                  ) : (
                    <span className="text-xs text-slate-300">{t('rankings.notPublished')}</span>
                  )}
                </TD>
                <TD>
                  {r.score != null ? (
                    <span className="text-xs font-semibold text-slate-700 tabular-nums">
                      {r.score}/100
                    </span>
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                </TD>
                <TD>
                  {r.sourceUrl ? (
                    <a
                      href={r.sourceUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      {usingQs ? t('rankings.qs.openProfile') : 'Open University Website'}
                    </a>
                  ) : (
                    <span className="text-xs text-slate-500">{r.source || '—'}</span>
                  )}
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}

      {visible.length > 0 && (
        <p className="flex items-center gap-1.5 text-xs text-slate-400">
          <Medal className="h-3.5 w-3.5" />
          {t('rankings.footer', { count: visible.length })}
        </p>
      )}
    </div>
  )
}

export default RankingsPage
