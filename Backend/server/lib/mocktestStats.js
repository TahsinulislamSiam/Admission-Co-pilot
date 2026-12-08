/** Aggregate stats over a user's saved mock attempts (pure, unit-tested). */

const round1 = (n) => Math.round(n * 10) / 10

/**
 * @param {Array<{percentage:number, subject:string, paper?:string|null, chapters:string[], mode:string}>} rows
 * tests = distinct test setups completed; attempts = every finished attempt.
 */
export function computeStats(rows) {
  const setups = new Set(
    rows.map((r) => JSON.stringify([r.subject, r.paper ?? '', [...(r.chapters || [])].sort(), r.mode]))
  )
  return {
    tests: setups.size,
    attempts: rows.length,
    bestPercentage: rows.length ? round1(Math.max(...rows.map((r) => r.percentage))) : null,
  }
}

/**
 * Lowest-accuracy chapters across all attempts. A chapter needs `minQuestions`
 * seen questions before it is ranked, so one lucky/unlucky answer is not "weak".
 * Accuracy = correct / questions seen (skipped counts against it).
 */
export function weakChapters(rows, { limit = 5, minQuestions = 3 } = {}) {
  const map = new Map()
  for (const r of rows) {
    for (const it of r.items || []) {
      if (!it.chapter) continue
      const key = `${r.subject}\u0000${it.chapter}`
      const e = map.get(key) || { subject: r.subject, chapter: it.chapter, total: 0, correct: 0 }
      e.total += 1
      if (it.status === 'correct') e.correct += 1
      map.set(key, e)
    }
  }
  return [...map.values()]
    .filter((e) => e.total >= minQuestions)
    .map((e) => ({ ...e, accuracy: round1((e.correct / e.total) * 100) }))
    .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total)
    .slice(0, limit)
}
