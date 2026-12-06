import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Compass,
  MessagesSquare,
  ShieldCheck,
  FileStack,
  BarChart3,
  Scale,
  GraduationCap,
  ArrowRight,
} from 'lucide-react'
import { Navbar, Footer } from '@/components/layout/Navbar'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ROUTES } from '@/routes/constants'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useReveal } from '@/hooks/useReveal'
import { cn } from '@/lib/utils'

/** Wrapper that fades + rises its children in the first time they scroll into view. */
function Reveal({ as: Tag = 'div', delay = 0, className, children, ...rest }) {
  const [ref, shown] = useReveal()
  return (
    <Tag
      ref={ref}
      className={cn(className, shown ? 'animate-fade-in-up' : 'opacity-0')}
      style={shown ? { animationDelay: `${delay}ms` } : undefined}
      {...rest}
    >
      {children}
    </Tag>
  )
}

/** One pass of the quote list; rendered twice to make the loop seamless. */
function QuoteRow({ quotes, duplicate = false }) {
  return (
    <ul className="flex shrink-0 items-center" aria-hidden={duplicate ? 'true' : undefined}>
      {quotes.map((quote, i) => (
        <li key={`${duplicate ? 'b' : 'a'}-${i}`} className="flex items-center whitespace-nowrap">
          <span className="mx-6 h-1 w-1 shrink-0 rounded-full bg-accent-500" aria-hidden="true" />
          <span className="text-sm font-medium text-brand-50/90">{quote}</span>
        </li>
      ))}
    </ul>
  )
}

/**
 * Endless horizontal quote band.
 *
 * The track holds the list twice and slides by exactly -50%, so the second copy
 * lands where the first started and the loop never jumps. Pauses while hovered
 * and stays completely still for `prefers-reduced-motion` visitors.
 */
function QuoteMarquee({ quotes, label }) {
  if (!quotes.length) return null
  return (
    <section
      className="group relative overflow-hidden border-y border-brand-900/40 bg-brand-600 py-3.5"
      aria-label={label}
    >
      {/* edge fades so quotes slide in/out instead of being cut off */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-brand-600 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-brand-600 to-transparent"
      />

      <div className="flex w-max animate-marquee group-hover:[animation-play-state:paused] motion-reduce:animate-none motion-reduce:px-4">
        <QuoteRow quotes={quotes} />
        <QuoteRow quotes={quotes} duplicate />
      </div>
    </section>
  )
}

const STEP_ICONS = [GraduationCap, Compass, Scale, MessagesSquare, FileStack, BarChart3]

const FEATURE_ICONS = {
  chat: MessagesSquare,
  verified: ShieldCheck,
  recommend: Compass,
  tests: FileStack,
  analysis: BarChart3,
  compare: Scale,
}

/** Public landing page: hero, 7-step "how it works", features, CTA. */
export default function LandingPage() {
  useDocumentTitle('nav.home')
  const { t } = useTranslation()

  // Motivational lines for the marquee band (one list per language).
  const marqueeQuotes = t('landing.quotes', { returnObjects: true })
  const quotes = Array.isArray(marqueeQuotes) ? marqueeQuotes : []

  // Live figures — nothing here is hardcoded, the counts come from the API.
  const steps = ['s1', 's3', 's4', 's5'].map((k, i) => ({
  const steps = ['s1', 's3', 's4', 's5', 's6', 's7'].map((k, i) => ({
    icon: STEP_ICONS[i],
    title: t(`landing.steps.${k}.title`),
    desc: t(`landing.steps.${k}.desc`),
  }))

  const features = [
    { key: 'chat', icon: FEATURE_ICONS.chat },
    { key: 'verified', icon: FEATURE_ICONS.verified },
    { key: 'recommend', icon: FEATURE_ICONS.recommend },
    { key: 'tests', icon: FEATURE_ICONS.tests },
    { key: 'analysis', icon: FEATURE_ICONS.analysis },
    { key: 'compare', icon: FEATURE_ICONS.compare },
  ]

  return (
    <div className="min-h-screen bg-slate-50">
      {/* ---------- Hero ---------- */}
      <section
        className="relative isolate border-b border-sky-200 bg-sky-200 bg-no-repeat"
        style={{
          backgroundImage: "url('/Images/Hero.png')",
          backgroundPosition: 'center center',
          backgroundSize: 'cover',
        }}
      >
        <Navbar />
        <div className="hero-container container-app relative flex min-h-[720px] flex-col items-center pt-12 text-center sm:min-h-[790px] lg:min-h-[66.67vw] lg:pt-16">
      <Navbar />

      {/* ---------- Hero ---------- */}
      <section className="relative isolate overflow-hidden border-b border-sky-200 bg-gradient-to-b from-sky-200 via-sky-100 to-white">
        <div className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-1/3 bg-gradient-to-t from-white/70 to-transparent" />
        <div className="container-app relative flex min-h-[720px] flex-col items-center pt-12 text-center sm:min-h-[790px] lg:min-h-[calc(66.67vw+360px)] lg:pt-16">
          <div className="relative z-10 flex w-full flex-col items-center">
              <span className="mb-5 inline-flex animate-pop-in items-center rounded-full border border-white/70 bg-white/55 px-4 py-1.5 text-sm font-medium text-sky-950 shadow-sm backdrop-blur">
                {t('landing.badge')}
              </span>
              <h1 className="max-w-4xl animate-fade-in-up font-display text-4xl font-semibold leading-[1.08] tracking-tight text-slate-950 [animation-delay:80ms] sm:text-5xl lg:text-6xl">
                {t('landing.heroTitle')}
              </h1>
              <p className="mt-5 max-w-2xl animate-fade-in-up text-base leading-relaxed text-slate-700 [animation-delay:180ms] sm:text-lg">
                {t('landing.heroSubtitle')}
              </p>
              <div className="mt-7 flex animate-fade-in-up flex-wrap justify-center gap-3 [animation-delay:280ms]">
                <Link to={ROUTES.register}>
                  <Button size="lg" className="rounded-full bg-slate-950 px-7 text-white shadow-lg hover:bg-slate-800">{t('landing.ctaPrimary')}</Button>
                </Link>
                <Link to={ROUTES.login}>
                  <Button size="lg" variant="ghost" className="rounded-full border border-slate-900/15 bg-white/65 px-7 text-slate-900 hover:bg-white">
                    {t('landing.ctaSecondary')}
                  </Button>
                </Link>
                <Link to={ROUTES.adminLogin}>
                  <Button size="lg" variant="ghost" className="rounded-full border border-slate-900/15 bg-white/65 text-slate-900 hover:bg-white">
                    <ShieldCheck className="h-4 w-4" />
                    {t('landing.adminLogin')}
                  </Button>
                </Link>
              </div>
          </div>

        </div>
      </section>

      {/* ---------- Motivational quote marquee ---------- */}
      <QuoteMarquee
        quotes={quotes}
        label={t('landing.quotesLabel', {
          defaultValue: 'Motivational quotes for admission candidates',
        })}
      />

      {/* ---------- How it works ---------- */}
      <section
        id="how-it-works"
        className="how-growth-section relative isolate min-h-[680px] scroll-mt-20 overflow-hidden bg-primarySky"
        style={{
          backgroundImage:
            'linear-gradient(to bottom, rgba(128,202,253,0.94) 0%, rgba(166,217,253,0.82) 18%, rgba(228,241,253,0.18) 38%, rgba(228,241,253,0) 52%), url(/Images/hero2.png)',
          backgroundPosition: 'center, center bottom',
          backgroundRepeat: 'no-repeat',
        }}
      >
        <div className="container-app relative z-10 py-12 sm:py-14">
          <Reveal className="mx-auto max-w-3xl text-center">
            <p className="text-sm font-semibold tracking-wide text-brand-700">
              {t('landing.badge')}
            </p>
            <h2 className="mt-3 font-display text-3xl font-semibold leading-tight text-slate-950 sm:text-4xl lg:text-5xl">
              <span className="relative isolate inline-block px-2 after:absolute after:inset-x-0 after:bottom-1 after:-z-10 after:h-4 after:-rotate-1 after:bg-accent-200">
                {t('landing.howTitle')}
              </span>
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-700 sm:text-lg">
              {t('landing.howSubtitle')}
            </p>
          </Reveal>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:mt-10 lg:w-3/4 lg:grid-cols-4">
            {steps.map((s, i) => (
              <Reveal key={i} delay={i * 70} className="h-full">
                <Card
                  className="group relative flex h-full min-h-[230px] flex-col overflow-hidden rounded-2xl border-white/90 bg-white p-5 shadow-lg shadow-sky-900/10 transition-transform duration-200 hover:-translate-y-1 sm:p-6"
                  style={{ backgroundColor: '#FFFFFF' }}
                >
                  <span className="absolute right-4 top-2 font-display text-4xl font-bold text-brand-100 transition-colors group-hover:text-brand-200">
                    0{i + 1}
                  </span>
                  <p className="pr-12 text-xs font-medium text-slate-500">STEP 0{i + 1}</p>
                  <h3 className="mt-2 text-xl font-semibold leading-snug text-slate-950">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.desc}</p>
                </Card>
              </Reveal>
            ))}
          </div>

          <div className="mt-7 flex justify-center">
            <Link to={ROUTES.register}>
              <Button size="lg" className="rounded-full bg-slate-950 px-8 text-white shadow-lg hover:bg-slate-800">
                {t('landing.ctaPrimary')}
              </Button>
            </Link>
          </div>

          <img
            src="/Images/Hero_Anime.png"
            alt="A cheerful group of students ready to begin their university admission journey"
            className="pointer-events-none absolute bottom-0 left-1/2 z-0 h-auto w-screen max-w-none -translate-x-1/2 [mask-image:linear-gradient(to_bottom,transparent_0%,black_16%)]"
          />
        </div>
      </section>

      {/* ---------- Motivational quote marquee ---------- */}
      <QuoteMarquee
        quotes={quotes}
        label={t('landing.quotesLabel', {
          defaultValue: 'Motivational quotes for admission candidates',
        })}
      />

      {/* ---------- How it works (6 steps) ---------- */}
      <section id="how-it-works" className="relative isolate overflow-hidden scroll-mt-20">
        {/* photo in a faded sepia tone (no overlay); the headline and cards sit on top */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-cover bg-[position:center_35%] bg-no-repeat"
          style={{ backgroundImage: "url('/Images/landing-steps.webp')" }}
        />

        {/* two crops of this section's own photo, tucked into the corners (z-0), behind the cards */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-2 right-0 z-0 hidden h-[261px] w-[480px] bg-[length:922px_auto] bg-[position:-127px_-127px] bg-no-repeat [mask-image:linear-gradient(to_bottom,black_55%,transparent),linear-gradient(to_left,black_60%,transparent)] [mask-composite:intersect] lg:block"
          style={{ backgroundImage: "url('/Images/landing-steps.webp')" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-2 left-0 z-0 hidden h-[210px] w-[420px] bg-[length:1200px_auto] bg-[position:-270px_-500px] bg-no-repeat [mask-image:linear-gradient(to_top,black_55%,transparent),linear-gradient(to_right,black_60%,transparent)] [mask-composite:intersect] lg:block"
          style={{ backgroundImage: "url('/Images/landing-steps.webp')" }}
        />

        <div className="container-app relative z-10 py-20">
          <Reveal className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-3xl font-medium text-brand-900 sm:text-4xl">
              {t('landing.howTitle')}
            </h2>
            <p className="mt-3 text-brand-900/90">{t('landing.howSubtitle')}</p>
          </Reveal>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {steps.map((s, i) => (
              <Reveal key={i} delay={i * 70}>
                <Card className="group relative h-full border-slate-200 bg-white/90 p-6 transition-colors duration-200 hover:bg-white">
                  <span className="absolute right-5 top-4 font-display text-3xl text-slate-300 transition-colors group-hover:text-accent-600">
                    {i + 1}
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-100 text-brand-700">
                    <s.icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-sm font-semibold text-slate-800">{s.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{s.desc}</p>
                </Card>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Features ---------- */}
      <section
        id="features"
        className="relative isolate overflow-hidden border-y border-slate-200 bg-slate-100 py-20 scroll-mt-20"
      >
        {/* books tucked into two corners, behind the cards (z-0); both are crops of one photo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-6 right-0 z-0 hidden h-[600px] w-[360px] bg-[length:1056px_auto] bg-[position:-696px_-29px] bg-no-repeat mix-blend-multiply [mask-image:linear-gradient(to_bottom,black_55%,transparent),linear-gradient(to_left,black_70%,transparent)] [mask-composite:intersect] lg:block"
          style={{ backgroundImage: "url('/Images/auth-bg.webp')" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-2 left-0 z-0 hidden h-[290px] w-[590px] bg-[length:1210px_auto] bg-[position:-44px_-429px] bg-no-repeat mix-blend-multiply [mask-image:linear-gradient(to_top,black_55%,transparent),linear-gradient(to_right,black_70%,transparent)] [mask-composite:intersect] lg:block"
          style={{ backgroundImage: "url('/Images/auth-bg.webp')" }}
        />
        <div className="container-app relative z-10">
          <Reveal className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-3xl font-medium text-slate-900 sm:text-4xl">
              {t('landing.featuresTitle')}
            </h2>
            <p className="mt-3 text-slate-500">{t('landing.featuresSubtitle')}</p>
          </Reveal>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ key, icon: Icon }, i) => (
              <Reveal key={key} delay={i * 70}>
                <Card className="group h-full p-6 transition-colors duration-200 hover:border-brand-300">
                  <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-600 text-white">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-semibold text-slate-800">
                    {t(`landing.feature${key.charAt(0).toUpperCase() + key.slice(1)}.title`)}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    {t(`landing.feature${key.charAt(0).toUpperCase() + key.slice(1)}.desc`)}
                  </p>
                </Card>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- CTA ---------- */}
      <section className="container-app py-20">
        <Reveal className="relative overflow-hidden rounded-2xl bg-brand-600 px-8 py-14 text-center sm:px-14">
          <h2 className="relative font-display text-3xl font-medium text-white sm:text-4xl">
            {t('landing.ctaTitle')}
          </h2>
          <p className="relative mx-auto mt-3 max-w-xl text-brand-100">{t('landing.ctaDesc')}</p>
          <div className="relative mt-8">
            <Link to={ROUTES.register}>
              <Button size="lg" variant="accent" className="group">
                {t('landing.ctaButton')}
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Button>
            </Link>
          </div>
        </Reveal>
      </section>

      <Footer />
    </div>
  )
}
