import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import { LogIn, ShieldCheck } from 'lucide-react'
import { AuthNavbar } from '@/components/layout/Navbar'
import { AuthBackground } from '../components/AuthBackground'
import { Button } from '@/components/ui/Button'
import { Input, PasswordInput, Field } from '@/components/ui/Input'
import { loginSchema } from '../validation'
import { authService } from '@/services/authService'
import { ROUTES } from '@/routes/constants'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

/**
 * Login page. On success redirects to `from` location, the admin dashboard for
 * admins, or the student dashboard. `/admin/login` renders this same form in
 * admin mode: only admin accounts are let in.
 */
export default function LoginPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const isAdminMode = location.pathname === ROUTES.adminLogin

  useDocumentTitle(isAdminMode ? 'auth.adminLoginTitle' : 'nav.login')

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  const onSubmit = async (values) => {
    try {
      const { user } = await authService.login(values)

      // The admin form only accepts admin accounts — a student who lands here
      // is signed straight back out instead of entering the student app.
      if (isAdminMode && user.role !== 'admin') {
        authService.logout()
        toast.error(t('auth.notAdminAccount'))
        return
      }

      toast.success(t('auth.loginSuccess'))
      const from = location.state?.from
      if (user.role === 'admin' && !from) navigate(ROUTES.adminOverview, { replace: true })
      else navigate(from || ROUTES.dashboard, { replace: true })
    } catch (e) {
      const errorMessage = e.message || e.normalized?.message
      const msg =
        errorMessage === 'userNotFound'
          ? 'userNotFound'
          : errorMessage === 'invalidCredentials'
            ? 'invalidCredentials'
            : errorMessage === 'timeout'
              ? 'timeout'
              : 'generic'
      setError('email', { message: msg })
    }
  }

  return (
    <div className="relative isolate flex min-h-screen flex-col bg-slate-50">
      <AuthNavbar />
      <AuthBackground />
      <div className="flex flex-1 items-center justify-center px-4 py-12 lg:justify-start lg:pl-12 xl:pl-24">
        <div className="w-full lg:w-[45%] lg:max-w-xl">
          <div className="rounded-2xl border border-white/60 bg-white/55 p-8 shadow-[0_8px_32px_rgba(35,40,38,0.12)] backdrop-blur-xl">
          <h1 className="text-center text-xl font-semibold text-slate-900">
            {isAdminMode ? t('auth.adminLoginTitle') : t('auth.loginTitle')}
          </h1>
          <p className="mt-1 text-center text-sm text-slate-500">
            {isAdminMode ? t('auth.adminLoginSubtitle') : t('auth.loginSubtitle')}
          </p>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6">
            <Field label={t('auth.email')} error={t(`auth.errors.${errors.email?.message}`, { defaultValue: '' })}>
              <Input type="email" placeholder="you@example.com" autoComplete="email" {...register('email')} />
            </Field>
            <Field label={t('auth.password')} error={t(`auth.errors.${errors.password?.message}`, { defaultValue: '' })}>
              <PasswordInput placeholder="••••••••" autoComplete="current-password" {...register('password')} />
            </Field>

            <div className="mb-4 text-right">
              <Link to={ROUTES.forgotPassword} className="text-sm font-medium text-brand-700 hover:underline">
                {t('auth.forgotLink')}
              </Link>
            </div>

            <Button type="submit" className="w-full" loading={isSubmitting}>
              {!isSubmitting && <LogIn className="h-4 w-4" />}
              {t('auth.loginCta')}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            {isAdminMode ? (
              <>
                <ShieldCheck className="mr-1 inline h-4 w-4 text-brand-600" />
                {t('auth.adminLoginHint')}
              </>
            ) : (
              <>
                {t('auth.dontHave')}{' '}
                <Link to={ROUTES.register} className="font-semibold text-brand-700 hover:underline">
                  {t('nav.register')}
                </Link>
              </>
            )}
          </p>
          </div>
          <Link
            to={ROUTES.landing}
            className="mt-5 block text-center text-3xl font-bold tracking-wide text-white/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] hover:text-white sm:text-4xl"
          >
            {t('common.appName')}
          </Link>
        </div>
      </div>
    </div>
  )
}
