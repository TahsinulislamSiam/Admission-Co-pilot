import { useMemo } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import { splitMath } from '../lib/mocktest'

/** Renders text containing `$…$` LaTeX with KaTeX. Plain parts stay React text (no raw HTML). */
export function MathText({ text, className }) {
  const parts = useMemo(
    () =>
      splitMath(text).map((p) =>
        p.type === 'math'
          ? {
              ...p,
              html: katex.renderToString(p.value, {
                displayMode: p.display,
                throwOnError: false,
                trust: false,
                output: 'htmlAndMathml',
              }),
            }
          : p
      ),
    [text]
  )
  return (
    <span className={className}>
      {parts.map((p, i) =>
        p.type === 'math' ? (
          <span key={i} dangerouslySetInnerHTML={{ __html: p.html }} />
        ) : (
          <span key={i} className="whitespace-pre-line">
            {p.value}
          </span>
        )
      )}
    </span>
  )
}
