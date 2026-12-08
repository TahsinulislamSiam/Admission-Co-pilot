import { NavLink, Link, Outlet, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'react-hot-toast'
import {
  GraduationCap,
  LayoutDashboard,
  UserRound,
  Building2,
  Landmark,
  Scale,
  MessagesSquare,
  Sparkles,
  FileStack,
  PenLine,
  PlayCircle,
  LifeBuoy,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Newspaper,
  Trophy,
  Layers,
  SearchCheck,
} from 'lucide-react'
import { ROUTES } from '@/routes/constants'
import { useAuthStore } from '@/store/authStore'
import { useUiStore } from '@/store/uiStore'
import { authService } from '@/services/authService'
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { cn } from '@/lib/utils'

// Grouped by what a student is doing: tracking, exploring, getting help, practising.
const navGroups = [
  [
    { to: ROUTES.dashboard, icon: LayoutDashboard, key: 'nav.dashboard' },
    { to: ROUTES.profile, icon: UserRound, key: 'nav.profile' },
  ],
  [
    { to: ROUTES.publicUniversities, icon: Landmark, key: 'nav.publicUniversities' },
    { to: ROUTES.privateUniversities, icon: Building2, key: 'nav.privateUniversities' },
    { to: ROUTES.professors, icon: GraduationCap, key: 'nav.professors' },
    { to: ROUTES.rankings, icon: Trophy, key: 'nav.rankings' },
    { to: ROUTES.compare, icon: Scale, key: 'nav.compare' },
  ],
  [
    { to: ROUTES.assistant, icon: MessagesSquare, key: 'nav.assistant' },
    { to: ROUTES.ask, icon: SearchCheck, key: 'nav.ask' },
    { to: ROUTES.recommendations, icon: Sparkles, key: 'nav.recommendations' },
    { to: ROUTES.platform, icon: Layers, key: 'nav.platform' },
  ],
  [
    { to: ROUTES.tests, icon: FileStack, key: 'nav.mockTests' },
    { to: ROUTES.writtenExams, icon: PenLine, key: 'nav.writtenExams' },
    { to: ROUTES.videos, icon: PlayCircle, key: 'nav.videos' },
    { to: ROUTES.newspaper, icon: Newspaper, key: 'nav.newspaper' },
    { to: ROUTES.mail, icon: LifeBuoy, key: 'nav.mail' },
  ],
]

/** Student app shell: fixed sidebar + topbar + content area. */
export function StudentLayout() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const isAdmin = useAuthStore((s) => s.user?.role === 'admin')
  const { sidebarOpen, toggleSidebar, setSidebarOpen } = useUiStore()

  const handleLogout = () => {
    authService.logout()
    toast.success(t('nav.logout'))
    navigate(ROUTES.landing, { replace: true })
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Sidebar (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
        <SidebarContent
          user={user}
          isAdmin={isAdmin}
          onLogout={handleLogout}
          t={t}
        />
      </aside>

      {/* Sidebar (mobile drawer) */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setSidebarOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-white shadow-xl">
            <SidebarContent
              user={user}
              isAdmin={isAdmin}
              onLogout={handleLogout}
              t={t}
              onClose={() => setSidebarOpen(false)}
            />
          </aside>
        </div>
      )}

      {/* Main */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={toggleSidebar}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label={t('nav.openMenu')}
            >
              {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <Link
              to={ROUTES.landing}
              className="hidden items-center gap-2 sm:flex lg:hidden"
              aria-label={t('nav.home')}
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
                <GraduationCap className="h-4 w-4" />
              </span>
              <span className="font-semibold text-slate-900">{t('common.appName')}</span>
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <LanguageSwitcher />
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-800">
              {(user?.name || 'U').slice(0, 1)}
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  )
}

/** Shared sidebar innards for desktop + mobile drawers. */
function SidebarContent({ user, isAdmin, onLogout, t, onClose }) {
  return (
    <>
      <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
        <Link
          to={ROUTES.landing}
          onClick={onClose}
          className="flex items-center gap-2"
          aria-label={t('nav.home')}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
            <GraduationCap className="h-5 w-5" />
          </span>
          <span className="text-base font-semibold text-slate-900">{t('common.appName')}</span>
        </Link>
        {onClose && (
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 scrollbar-slim">
        {navGroups.map((group, gi) => (
          <div
            key={gi}
            className={cn('space-y-0.5', gi > 0 && 'mt-3 border-t border-slate-200/70 pt-3')}
          >
            {group.map(({ to, icon: Icon, key }) => (
              <NavLink
                key={to}
                to={to}
                onClick={onClose}
                className={({ isActive }) =>
                  cn(
                    'flex h-9 items-center gap-3 rounded-lg px-3 text-sm transition-colors',
                    isActive
                      ? 'bg-slate-100 font-medium text-slate-900 shadow-[inset_2px_0_0_0_theme(colors.brand.600)]'
                      : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900'
                  )
                }
              >
                <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.5} />
                {t(key)}
              </NavLink>
            ))}
          </div>
        ))}

        {isAdmin && (
          <NavLink
            to={ROUTES.adminOverview}
            onClick={onClose}
            className={({ isActive }) =>
              cn(
                'mt-3 flex h-9 items-center gap-3 rounded-lg px-3 text-sm text-brand-700',
                isActive ? 'bg-brand-50 text-brand-800' : 'text-brand-700 hover:bg-brand-50'
              )
            }
          >
            <ShieldCheck className="h-[18px] w-[18px]" />
            {t('nav.admin')}
          </NavLink>
        )}
      </nav>

      <div className="border-t border-slate-100 p-4">
        <div className="mb-3 flex items-center gap-3 px-1">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-800">
            {(user?.name || 'U').slice(0, 1)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-800">{user?.name}</p>
            <p className="truncate text-xs text-slate-400">{user?.email}</p>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-600"
        >
          <LogOut className="h-4 w-4" />
          {t('nav.logout')}
        </button>
      </div>
    </>
  )
}
