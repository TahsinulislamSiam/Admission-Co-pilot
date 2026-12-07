import { useTranslation } from 'react-i18next'
import { useNavigate, Link } from 'react-router-dom'
import {
  FileStack,
  TrendingUp,
  Trophy,
  PlayCircle,
  ArrowRight,
  Sparkles,
  MessagesSquare,
  Landmark,
  GraduationCap,
  Building2,
  UserRound,
  LifeBuoy,
  Newspaper,
  BookOpen,
  Clock3,
  ChevronRight,
} from 'lucide-react'
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { useDashboardAnalytics } from '../hooks/useDashboard'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card'
import { Skeleton, SkeletonList } from '@/components/ui/Skeleton'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { useLocale } from '@/hooks/useLocale'
import { formatDate } from '@/lib/utils'
import { ROUTES, route } from '@/routes/constants'
import { MISTAKE_TYPE_COLORS, MISTAKE_TYPES } from '@/lib/constants'
import { useAuthStore } from '@/store/authStore'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useUnreadMail } from '@/features/mail/hooks/useMail'

const quickLinks = [
  { to: ROUTES.assistant, icon: MessagesSquare, key: 'nav.assistant' },
  { to: ROUTES.recommendations, icon: Sparkles, key: 'nav.recommendations' },
  { to: ROUTES.publicUniversities, icon: Landmark, key: 'nav.publicUniversities' },
  { to: ROUTES.privateUniversities, icon: Building2, key: 'nav.privateUniversities' },
  { to: ROUTES.professors, icon: GraduationCap, key: 'nav.professors' },
  { to: ROUTES.newspaper, icon: Newspaper, key: 'nav.newspaper' },
  { to: ROUTES.mail, icon: LifeBuoy, key: 'nav.mail' },
  { to: ROUTES.profile, icon: UserRound, key: 'nav.profile' },
]

/**
 * FR-8 — student dashboard:
 * test history line chart, weak topics bar chart, mistake-type donut,
 * suggested next practice and quick links.
 */
export default function DashboardPage() {
  useDocumentTitle('nav.dashboard')
  const { t } = useTranslation()
  const { data: unreadMail = 0 } = useUnreadMail()
  const { lang } = useLocale()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const { data: analytics, isLoading } = useDashboardAnalytics()

  if (isLoading)
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full" />
        <SkeletonList count={2} className="h-64" />
      </div>
    )

  const noData = !analytics || analytics.testsTaken === 0

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <main className="min-w-0">
      {/* header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium text-slate-900">
            {t('dashboard.welcome', { name: (user?.name || '').split(' ')[0] })}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t('dashboard.subtitle')}</p>
        </div>
      </div>

      {/* Continue preparing: prominent actions take the place of generic course cards. */}
      <section className="mb-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">{t('dashboard.suggestedTitle')}</h2>
          <span className="text-xs font-medium text-slate-500">{t('dashboard.subtitle')}</span>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Link
            to={ROUTES.tests}
            className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-md shadow-slate-900/5 transition hover:-translate-y-0.5 hover:border-sky-500 hover:shadow-card-hover"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-600 text-white">
                <BookOpen className="h-5 w-5" />
              </span>
              <ChevronRight className="h-5 w-5 text-slate-400 transition group-hover:translate-x-1 group-hover:text-sky-700" />
            </div>
            <h3 className="mt-4 font-semibold text-slate-900">{t('nav.mockTests')}</h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-500">{t('dashboard.takeFirstTest')}</p>
            <div className="mt-5 flex items-center gap-2 text-sm font-semibold text-sky-700">
              {t('dashboard.startSuggested')} <ArrowRight className="h-4 w-4" />
            </div>
          </Link>
          <Link
            to={ROUTES.assistant}
            className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-md shadow-slate-900/5 transition hover:-translate-y-0.5 hover:border-sky-500 hover:shadow-card-hover"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-600 text-white">
                <Sparkles className="h-5 w-5" />
              </span>
              <ChevronRight className="h-5 w-5 text-slate-400 transition group-hover:translate-x-1 group-hover:text-sky-700" />
            </div>
            <h3 className="mt-4 font-semibold text-slate-900">{t('nav.assistant')}</h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-500">{t('dashboard.suggestedSubtitle')}</p>
            <div className="mt-5 flex items-center gap-2 text-sm font-semibold text-sky-700">
              {t('dashboard.quickLinks')} <ArrowRight className="h-4 w-4" />
            </div>
          </Link>
        </div>
      </section>

      {noData ? (
        <Card className="overflow-hidden shadow-md shadow-slate-900/5">
          <div className="grid items-center gap-8 p-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:p-10">
            <div>
              <h2 className="text-2xl font-medium leading-snug text-slate-900">{t('dashboard.noData')}</h2>
              <p className="mt-3 max-w-md text-[15px] leading-relaxed text-slate-500">
                {t('dashboard.noDataDesc')}
              </p>
              <Link to={ROUTES.tests} className="mt-6 inline-block">
                <Button>
                  {t('dashboard.takeFirstTest')}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
            <EmptyChartSketch label={t('dashboard.emptyChartHint')} />
          </div>
        </Card>
      ) : (
        <>
          {/* stat cards */}
          <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { icon: FileStack, label: t('dashboard.testsTaken'), value: analytics.testsTaken, tone: 'text-brand-600' },
              { icon: TrendingUp, label: t('dashboard.avgScore'), value: `${analytics.avgScore}%`, tone: 'text-sky-600' },
              { icon: Trophy, label: t('dashboard.bestScore'), value: `${analytics.bestScore}%`, tone: 'text-accent-500' },
              { icon: PlayCircle, label: t('dashboard.lastScore'), value: `${analytics.lastScore}%`, tone: 'text-emerald-600' },
            ].map((s, i) => (
              <Card key={i} className="shadow-md shadow-slate-900/5">
                <CardContent className="py-4">
                  <p className="text-xs text-slate-500">{s.label}</p>
                  <p className="mt-1 text-3xl font-medium tabular-nums text-slate-900">{s.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* charts row 1: history */}
          <Card className="mb-6 shadow-md shadow-slate-900/5">
            <CardHeader>
              <CardTitle>{t('dashboard.historyChartTitle')}</CardTitle>
              <p className="mt-0.5 text-xs text-slate-400">{t('dashboard.historyChartSubtitle')}</p>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics.history} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                    <XAxis
                      dataKey="label"
                      tickFormatter={(v, i) => `${i + 1}`}
                      tick={{ fontSize: 11, fill: '#667F88' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 11, fill: '#667F88' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ stroke: '#2C678E', strokeDasharray: '4 4' }}
                      contentStyle={{ borderRadius: 12, border: '1px solid #C4DDED', fontSize: 13 }}
                      formatter={(value) => [`${value}%`, t('dashboard.score')]}
                      labelFormatter={(v, payload) => {
                        const p = payload?.[0]?.payload
                        return p ? `${lang === 'bn' ? p.title?.bn : p.title?.en} · ${formatDate(p.date, lang)}` : v
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="percentage"
                      stroke="#2C678E"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#2C678E' }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* charts row 2: weak topics + mistake donut */}
          <div className="mb-6 grid gap-6 lg:grid-cols-2">
            {/* weak topics bar */}
            <Card className="shadow-md shadow-slate-900/5">
              <CardHeader>
                <CardTitle>{t('dashboard.weakTopicsTitle')}</CardTitle>
                <p className="mt-0.5 text-xs text-slate-400">{t('dashboard.weakTopicsSubtitle')}</p>
              </CardHeader>
              <CardContent>
                {analytics.weakTopics.length === 0 ? (
                  <p className="py-10 text-center text-sm text-slate-400">{t('analysis.correctBadge')} 100%</p>
                ) : (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.weakTopics}
                        layout="vertical"
                        margin={{ top: 4, right: 24, left: 8, bottom: 4 }}
                      >
                        <XAxis type="number" hide />
                        <YAxis
                          type="category"
                          dataKey="topicLabel"
                          width={130}
                          tick={{ fontSize: 11, fill: '#394441' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: 'rgba(107,145,82,0.08)' }}
                          contentStyle={{ borderRadius: 12, border: '1px solid #D7EAF4', fontSize: 13 }}
                          formatter={(v) => [v, t('dashboard.wrongCount')]}
                        />
                        <Bar dataKey="wrong" radius={[0, 8, 8, 0]} fill="#232826" barSize={18} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* mistake types donut */}
            <Card className="shadow-md shadow-slate-900/5">
              <CardHeader>
                <CardTitle>{t('dashboard.mistakeChartTitle')}</CardTitle>
                <p className="mt-0.5 text-xs text-slate-400">{t('dashboard.mistakeChartSubtitle')}</p>
              </CardHeader>
              <CardContent>
                <div className="flex h-64 items-center">
                  <div className="h-full flex-1">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={MISTAKE_TYPES.map((mt) => ({
                            name: t(`analysis.mistakeTypes.${mt}`),
                            value: analytics.mistakeCounts?.[mt] || 0,
                            key: mt,
                          }))}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={58}
                          outerRadius={88}
                          paddingAngle={3}
                        >
                          {MISTAKE_TYPES.map((mt) => (
                            <Cell key={mt} fill={MISTAKE_TYPE_COLORS[mt]} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{ borderRadius: 12, border: '1px solid #D7EAF4', fontSize: 13 }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="w-40 shrink-0 space-y-2">
                    {MISTAKE_TYPES.map((mt) => (
                      <div key={mt} className="flex items-center gap-2 text-xs">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ background: MISTAKE_TYPE_COLORS[mt] }}
                        />
                        <span className="flex-1 text-slate-600">{t(`analysis.mistakeTypes.${mt}`)}</span>
                        <span className="font-semibold text-slate-800">
                          {analytics.mistakeCounts[mt] || 0}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* suggested next practice + quick links */}
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="shadow-md shadow-slate-900/5 lg:col-span-2">
              <CardHeader>
                <CardTitle>{t('dashboard.suggestedTitle')}</CardTitle>
                <p className="mt-0.5 text-xs text-slate-400">{t('dashboard.suggestedSubtitle')}</p>
              </CardHeader>
              <CardContent className="space-y-3">
                {suggestedTests(analytics).map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/60 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {lang === 'bn' ? s.title.bn : s.title.en}
                      </p>
                      <p className="text-xs text-slate-500">
                        {lang === 'bn' ? s.subject.bn : s.subject.en} ·{' '}
                        {t('dashboard.mistakeCount', { count: s.mistakes })}
                      </p>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => navigate(route(ROUTES.testInstructions, { id: s.id }))}>
                      {t('dashboard.startSuggested')}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* quick links */}
            <Card className="shadow-md shadow-slate-900/5">
              <CardHeader>
                <CardTitle>{t('dashboard.quickLinks')}</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2">
                {quickLinks.map(({ to, icon: Icon, key }) => (
                  <Link
                    key={to}
                    to={to}
                    className="flex items-center gap-3 rounded-lg border border-slate-100 px-3 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"
                  >
                    <Icon className="h-4 w-4 text-brand-600" />
                    {t(key)}
                    {key === 'nav.mail' && unreadMail > 0 && (
                      <span className="rounded-full bg-brand-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        {unreadMail}
                      </span>
                    )}
                    <ArrowRight className="ml-auto h-3.5 w-3.5 text-slate-300" />
                  </Link>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* recent results */}
          <Card className="mt-6 shadow-md shadow-slate-900/5">
            <CardHeader>
              <CardTitle>{t('dashboard.recentResults')}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 sm:grid-cols-2">
              {[...analytics.history].reverse().slice(0, 6).map((h) => (
                <Link
                  key={h.attemptId}
                  to={route(ROUTES.testResult, { attemptId: h.attemptId })}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-4 py-3 transition-colors hover:border-brand-200 hover:bg-brand-50/50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-700">
                      {lang === 'bn' ? h.title?.bn : h.title?.en}
                    </p>
                    <p className="text-xs text-slate-400">{formatDate(h.date, lang)}</p>
                  </div>
                  <Badge variant={h.percentage >= 60 ? 'success' : h.percentage >= 40 ? 'warning' : 'danger'}>
                    {h.percentage}%
                  </Badge>
                </Link>
              ))}
            </CardContent>
          </Card>
        </>
      )}
      </main>
      <DashboardSidePanel analytics={analytics} user={user} t={t} />
    </div>
  )
}

function DashboardSidePanel({ analytics, user, t }) {
  const recent = (analytics?.history ?? []).slice(-7)
  const stats = analytics
    ? [
        { label: t('dashboard.testsTaken'), value: analytics.testsTaken },
        { label: t('dashboard.avgScore'), value: `${analytics.avgScore}%` },
        { label: t('dashboard.bestScore'), value: `${analytics.bestScore}%` },
      ]
    : [{ label: t('dashboard.testsTaken'), value: 0 }]

  return (
    <aside className="space-y-5 xl:sticky xl:top-20">
      <Card className="overflow-hidden shadow-md shadow-slate-900/5">
        <div className="bg-brand-50 p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-500 text-lg font-semibold text-white ring-4 ring-white">
              {(user?.name || 'U').slice(0, 1)}
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold text-slate-900">{user?.name}</p>
              <p className="truncate text-xs text-slate-600">{user?.email}</p>
            </div>
          </div>
          <Link to={ROUTES.profile} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
            {t('nav.profile')} <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-3 divide-x divide-slate-100 px-2 py-4 text-center">
          {stats.map((stat) => (
            <div key={stat.label} className="px-1">
              <p className="text-lg font-semibold tabular-nums text-slate-900">{stat.value}</p>
              <p className="mt-1 text-[11px] leading-tight text-slate-500">{stat.label}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card className="shadow-md shadow-slate-900/5">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>{t('dashboard.historyChartTitle')}</CardTitle>
          <Clock3 className="h-4 w-4 text-sky-700" />
        </CardHeader>
        <CardContent>
          {recent.length ? (
            <>
              <div className="h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={recent} margin={{ top: 8, right: 0, left: -28, bottom: 0 }}>
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: '#687D85' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis domain={[0, 100]} hide />
                    <Tooltip
                      cursor={{ fill: 'rgba(44,103,142,0.1)' }}
                      contentStyle={{ borderRadius: 12, border: '1px solid #C4DDED', fontSize: 12 }}
                      formatter={(value) => [`${value}%`, t('dashboard.score')]}
                    />
                    <Bar dataKey="percentage" fill="#2C678E" radius={[6, 6, 0, 0]} maxBarSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-2 text-xs text-slate-500">{t('dashboard.historyChartSubtitle')}</p>
            </>
          ) : (
            <div className="py-3">
              <p className="text-sm font-medium text-slate-800">{t('dashboard.noData')}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">{t('dashboard.emptyChartHint')}</p>
              <Link to={ROUTES.tests} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-700">
                {t('dashboard.takeFirstTest')} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-md shadow-slate-900/5">
        <CardHeader>
          <CardTitle>{t('dashboard.weakTopicsTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {analytics?.weakTopics?.length ? analytics.weakTopics.slice(0, 3).map((topic) => (
            <Link
              key={topic.topic}
              to={ROUTES.tests}
              className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5 transition hover:bg-brand-50"
            >
              <span className="min-w-0 truncate text-sm font-medium text-slate-700">{topic.topicLabel}</span>
              <span className="shrink-0 text-xs text-slate-500">
                {topic.wrong} {t('dashboard.wrongCount').toLowerCase()}
              </span>
            </Link>
          )) : (
            <p className="py-2 text-sm leading-relaxed text-slate-500">{t('dashboard.noDataDesc')}</p>
          )}
        </CardContent>
      </Card>
    </aside>
  )
}

/** A faint, hand-drawn style outline of the score chart this page will show. */
function EmptyChartSketch({ label }) {
  return (
    <div className="relative h-44 rounded-xl border border-dashed border-slate-300 bg-slate-50/70">
      <svg viewBox="0 0 320 160" className="absolute inset-0 h-full w-full" aria-hidden>
        {[40, 80, 120].map((y) => (
          <line key={y} x1="16" x2="304" y1={y} y2={y} stroke="#D7EAF4" strokeWidth="1" />
        ))}
        <path
          d="M16 118 C 60 108, 84 124, 120 96 S 190 70, 224 78 S 280 44, 304 34"
          fill="none"
          stroke="#2C678E"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="2 7"
        />
        <circle cx="304" cy="34" r="4" fill="#2C678E" />
      </svg>
      <p className="absolute bottom-3 left-4 text-xs text-slate-400">{label}</p>
    </div>
  )
}

/** Pick practice suggestions from weak topics (uses the seeded test list). */
function suggestedTests(analytics) {
  const suggestions = [
    {
      id: 'test-math-01',
      title: { bn: 'গণিত — ক্যালকুলাস ও ত্রিকোণমিতি', en: 'Math — Calculus & Trigonometry' },
      subject: { bn: 'গণিত', en: 'Mathematics' },
      topicKeys: ['Calculus', 'Integration', 'Trigonometry', 'Probability', 'Vectors'],
      mistakes: 0,
    },
    {
      id: 'test-phy-01',
      title: { bn: 'পদার্থবিজ্ঞান — নিউটনীয় বলবিদ্যা ও আলোকবিজ্ঞান', en: 'Physics — Mechanics & Optics' },
      subject: { bn: 'পদার্থবিজ্ঞান', en: 'Physics' },
      topicKeys: ['Newtonian Mechanics', 'Optics', 'Electricity', 'Thermodynamics', 'Modern Physics'],
      mistakes: 0,
    },
    {
      id: 'test-chem-01',
      title: { bn: 'রসায়ন — পর্যায় সারণি ও স্টয়োকিওমেট্রি', en: 'Chemistry — Periodic Table & Stoichiometry' },
      subject: { bn: 'রসায়ন', en: 'Chemistry' },
      topicKeys: ['Periodic Table', 'Stoichiometry', 'Organic Chemistry', 'Acids & Bases'],
      mistakes: 0,
    },
    {
      id: 'test-bangla-01',
      title: { bn: 'বাংলা — ব্যাকরণ ও সাহিত্য', en: 'Bangla — ব্যাকরণ ও সাহিত্য' },
      subject: { bn: 'বাংলা', en: 'Bangla' },
      topicKeys: ['বাংলা ব্যাকরণ', 'বাংলা সাহিত্য'],
      mistakes: 0,
    },
    {
      id: 'test-eng-01',
      title: { bn: 'ইংরেজি — গ্রামার ও সাহিত্য', en: 'English — Grammar & Literature' },
      subject: { bn: 'ইংরেজি', en: 'English' },
      topicKeys: ['Grammar', 'Vocabulary', 'Literature'],
      mistakes: 0,
    },
  ]

  for (const s of suggestions) {
    s.mistakes = (analytics.weakTopics ?? []).filter(
      (wt) => s.topicKeys.includes(wt.topic) || s.topicKeys.includes(wt.topicLabel)
    ).length
  }
  return suggestions.sort((a, b) => b.mistakes - a.mistakes).slice(0, 3)
}
