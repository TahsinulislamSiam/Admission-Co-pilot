import { useTranslation } from 'react-i18next'
import { Check, X } from 'lucide-react'
import { MathText } from './MathText'
import { cn } from '@/lib/utils'

/**
 * Options of one question. Interactive (radio group) while answering; read-only
 * with correct/wrong highlighting once `correct` is known.
 */
export function OptionList({ name, options, selected, correct, onSelect, disabled, label }) {
  const { t } = useTranslation()
  const reveal = Boolean(correct)
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-2">
      {Object.entries(options || {}).map(([key, text]) => {
        const isSel = selected === key
        const isRight = reveal && key === correct
        const isWrong = reveal && isSel && key !== correct
        return (
          <label
            key={key}
            className={cn(
              'flex items-start gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors focus-within:ring-2 focus-within:ring-brand-500',
              disabled ? 'cursor-default' : 'cursor-pointer hover:bg-slate-50',
              isRight && 'border-emerald-400 bg-emerald-50 text-emerald-900',
              isWrong && 'border-rose-400 bg-rose-50 text-rose-900',
              !reveal && isSel && 'border-brand-600 bg-brand-50',
              !isRight && !isWrong && !(isSel && !reveal) && 'border-slate-200'
            )}
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              value={key}
              checked={isSel}
              disabled={disabled}
              onChange={() => onSelect?.(key)}
            />
            <span className="font-semibold">{key}.</span>
            <MathText text={text} className="min-w-0 flex-1 break-words" />
            {isRight && (
              <>
                <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span className="sr-only">{t('mocktest.correctOption')}</span>
              </>
            )}
            {isWrong && (
              <>
                <X className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span className="sr-only">{t('mocktest.yourWrongOption')}</span>
              </>
            )}
          </label>
        )
      })}
    </div>
  )
}

/** Solution block; never invents one when the bank has none. */
export function SolutionBlock({ solution }) {
  const { t } = useTranslation()
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-700">
      <p className="mb-1 font-semibold text-slate-800">{t('mocktest.solution')}</p>
      {solution ? (
        <MathText text={solution} className="break-words" />
      ) : (
        <p className="text-slate-500">{t('mocktest.noSolution')}</p>
      )}
    </div>
  )
}
