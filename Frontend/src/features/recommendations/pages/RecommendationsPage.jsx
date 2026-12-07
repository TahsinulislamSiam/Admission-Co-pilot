import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Sparkles, SearchX, UserRoundCog, GraduationCap, Wallet } from 'lucide-react'
import { useRecommendations } from '../hooks/useRecommendations'
import { RecommendationCard, RecommendationFilters } from '../components/RecommendationCard'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { SkeletonList } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/common/EmptyState'
import { useAuthStore } from '@/store/authStore'
import { ROUTES } from '@/routes/constants'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { daysUntil } from '@/lib/utils'

/**
 * AI-4 — up to 10 university-department recommendations with
 * match reasons, total cost, eligibility badge and a budget/GPA filter bar.
 */
export default function RecommendationsPage() {
  useDocumentTitle('nav.recommendations')
  const { t } = useTranslation()
  const profile = useAuthStore((s) => s.user?.profile)
  const { data: items, isLoading, isError, error } = useRecommendations()

  const [filters, setFilters] = useState({
    budget: Infinity,
    budgetIndex: 4,
    minGpa: 0,
    sort: 'match',
  })

  const incomplete = isError && error?.message === 'profileIncomplete'

  const visible = useMemo(() => {
    if (!items) return []
    let list = items.filter((it) => {
      if (filters.budget !== Infinity && it.totalCost > filters.budget) return false
      return true
    })
    // GPA filter applies to private deptKey options & eligibility sanity
    if (filters.minGpa > 0 && profile?.hscGpa != null && filters.minGpa > profile.hscGpa) {
      // filter shows what WOULD be possible at that GPA — hide clearly ineligible
      list = list.filter((it) => it.eligibility !== 'ineligible')
    }
    list = [...list].sort((a, b) => {
      if (filters.sort === 'cost') return a.totalCost - b.totalCost
      if (filters.sort === 'deadline') {
        const da = daysUntil(a.deadline) ?? 9999
        const db = daysUntil(b.deadline) ?? 9999
        return da - db
      }
      return b.matchScore - a.matchScore
    })
    return list
  }, [items, filters, profile])

  if (incomplete || (!profile?.hscGpa && !isLoading)) {
    return (
      <Card className="shadow-md shadow-slate-900/5">
        <EmptyState
          icon={UserRoundCog}
          title={t('recommendations.profileIncomplete')}
          description={t('recommendations.profileIncompleteDesc')}
          action={
            <Link to={ROUTES.profile}>
              <Button>
                {t('recommendations.updateProfile')}
              </Button>
            </Link>
          }
        />
      </Card>
    )
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex items-center gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-600 text-white shadow-sm">
          <Sparkles className="h-6 w-6" />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-slate-900">{t('recommendations.title')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('recommendations.subtitle')}</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { icon: Sparkles, label: t('common.resultsCount', { count: visible.length }), value: visible.length, tone: 'bg-sky-100 text-sky-800' },
          { icon: GraduationCap, label: t('profile.hscGpa'), value: profile?.hscGpa?.toFixed(2) ?? '—', tone: 'bg-brand-50 text-brand-700' },
          { icon: Wallet, label: t('profile.budget'), value: profile?.budget != null ? `৳${profile.budget.toLocaleString('en-IN')}` : '—', tone: 'bg-accent-100 text-accent-800' },
        ].map(({ icon: Icon, label, value, tone }, i) => (
          <Card key={i} className="shadow-md shadow-slate-900/5">
            <div className="flex items-center gap-4 p-5">
              <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${tone}`}>
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs text-slate-500">{label}</p>
                <p className="mt-0.5 truncate text-xl font-semibold tabular-nums text-slate-900">{value}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        {/* profile summary chip */}
        <div className="inline-flex flex-wrap items-center gap-2 text-sm font-medium text-slate-700">
          {t('recommendations.basedOnProfile')}:
          <span className="rounded-lg bg-sky-50 px-2.5 py-1 text-xs text-sky-800">
            HSC {profile?.hscGpa?.toFixed(2)} · SSC {profile?.sscGpa?.toFixed(2)}
          </span>
          <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs text-brand-800">
            {t(`profile.groups.${profile?.group}`)}
          </span>
          {profile?.budget != null && (
            <span className="rounded-lg bg-accent-50 px-2.5 py-1 text-xs text-slate-800">
              {t('profile.budget')}: ৳{profile.budget.toLocaleString('en-IN')}
            </span>
          )}
        </div>
      </div>

      <RecommendationFilters value={filters} onChange={setFilters} />

      {isLoading ? (
        <SkeletonList count={4} className="h-64" />
      ) : visible.length === 0 ? (
        <Card className="shadow-md shadow-slate-900/5">
          <EmptyState
            icon={SearchX}
            title={t('recommendations.noResults')}
            description={t('recommendations.noResultsDesc')}
          />
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {visible.slice(0, 10).map((item, i) => (
            <RecommendationCard key={item.id} item={item} index={i} />
          ))}
        </div>
      )}
    </div>
  )
}
