import { motion, useReducedMotion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useCountUp } from '@/hooks/useCountUp'

/** Shared spring so all three cards land with the same weight. */
const LANDING_SPRING = { type: 'spring', stiffness: 190, damping: 22, mass: 0.9 }
const HOVER_SPRING = { type: 'spring', stiffness: 320, damping: 18 }

const cardVariants = {
  hidden: { opacity: 0, y: 22, scale: 0.94 },
  visible: { opacity: 1, y: 0, scale: 1 },
}

/**
 * One live figure.
 *
 * Motion in three parts, all skipped for `prefers-reduced-motion`:
 *  - the card springs up into place, staggered by `delay`;
 *  - a single sheen sweeps across the card once it has landed;
 *  - the icon wears a slow pulse halo, and the card lifts on hover.
 * The number itself counts up through `useCountUp` (which also honours reduced
 * motion), and a skeleton holds the line until the count arrives.
 */
function StatCard({ icon: Icon, value, label, delay = 0, shown, failed }) {
  const { i18n } = useTranslation()
  const reduce = useReducedMotion()
  const count = useCountUp(value, { enabled: Boolean(shown) && !reduce })

  const loading = value == null && !failed
  const display = failed
    ? '—'
    : loading
      ? null
      : new Intl.NumberFormat(i18n.language?.startsWith('bn') ? 'bn-BD' : 'en-US').format(
          count ?? value
        )

  const delaySeconds = delay / 1000

  return (
    <motion.div
      variants={cardVariants}
      initial="hidden"
      animate={shown ? 'visible' : 'hidden'}
      transition={{ ...LANDING_SPRING, delay: reduce ? 0 : delaySeconds }}
      whileHover={reduce ? undefined : { y: -5, transition: HOVER_SPRING }}
      className="group relative isolate overflow-hidden rounded-xl bg-white/60 p-3 ring-1 ring-slate-200/80 transition-colors duration-300 hover:bg-white hover:ring-brand-300 sm:p-5"
    >
      {/* sheen: runs once, just after the card settles */}
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(105deg,transparent_38%,rgba(255,255,255,0.85)_50%,transparent_62%)]"
        initial={{ x: '-110%' }}
        animate={shown && !reduce ? { x: '110%' } : { x: '-110%' }}
        transition={{ duration: 1.05, delay: delaySeconds + 0.3, ease: 'easeInOut' }}
      />

      <span className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-brand-100 text-brand-700 transition-colors duration-300 group-hover:bg-brand-600 group-hover:text-white sm:h-9 sm:w-9">
        {!reduce && (
          <motion.span
            aria-hidden="true"
            className="absolute inset-0 rounded-lg bg-brand-400/40"
            animate={{ scale: [1, 1.45], opacity: [0.4, 0] }}
            transition={{
              duration: 2.6,
              repeat: Infinity,
              ease: 'easeOut',
              delay: delaySeconds + 0.6,
            }}
          />
        )}
        <Icon className="relative h-5 w-5" strokeWidth={1.75} />
      </span>

      {loading ? (
        <>
          <span
            aria-hidden="true"
            className="mt-3 block h-8 w-14 animate-pulse rounded bg-slate-200"
          />
          <span className="sr-only">{label}</span>
        </>
      ) : (
        <p className="mt-3 font-display text-2xl font-medium tabular-nums text-brand-700 sm:text-3xl">
          {display}
        </p>
      )}

      {/* accent rule that draws itself after the card lands */}
      <motion.span
        aria-hidden="true"
        className="mt-2 block h-0.5 rounded-full bg-accent-500/70"
        initial={{ width: 0 }}
        animate={{ width: shown ? '2rem' : 0 }}
        transition={{ duration: 0.6, delay: delaySeconds + 0.2, ease: [0.22, 1, 0.36, 1] }}
      />

      <p className="mt-2 text-xs leading-snug text-slate-500">{label}</p>
    </motion.div>
  )
}

/**
 * The "live data" ledger strip: three live counts from the API.
 *
 * `shown` comes from the page's `useReveal`, so the cards wait until the strip
 * scrolls into view and never animate off-screen.
 */
export default function LiveStats({ cards, shown, failed }) {
  return (
    <div className="mt-3 grid grid-cols-3 gap-2 pb-10 sm:gap-4">
      {cards.map((card, i) => (
        <StatCard
          key={card.key}
          icon={card.icon}
          value={card.value}
          label={card.label}
          failed={failed}
          shown={shown}
          delay={120 + i * 110}
        />
      ))}
    </div>
  )
}
