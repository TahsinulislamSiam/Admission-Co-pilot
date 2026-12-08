/** Built-in question-bank fixture for local development (RAG_API_URL unset). */

const DOCS = [
  {
    document_id: 'mock-phy-1',
    question: 'বলের মাত্রা সমীকরণ কোনটি? $[MLT^{-2}]$ কোন রাশির মাত্রা?',
    options: { A: 'ভরবেগ', B: 'বল', C: 'কাজ', D: 'ক্ষমতা' },
    correct_answer: 'B',
    solution: 'বল $F = ma$, তাই মাত্রা $= M \\cdot LT^{-2} = [MLT^{-2}]$।',
    subject: 'পদার্থবিজ্ঞান',
    paper: '১ম পত্র',
    chapter: 'ভৌতজগৎ ও পরিমাপ',
  },
  {
    document_id: 'mock-phy-2',
    question: 'একটি বস্তু $v = u + at$ সূত্র মেনে চলে। $u=2$, $a=3$, $t=4$ হলে $v$ কত?',
    options: { A: '10', B: '12', C: '14', D: '16' },
    correct_answer: 'C',
    solution: null,
    subject: 'পদার্থবিজ্ঞান',
    paper: '১ম পত্র',
    chapter: 'ভৌতজগৎ ও পরিমাপ',
  },
  {
    document_id: 'mock-phy-3',
    question: 'নিচের কোনটি স্কেলার রাশি?',
    options: { A: 'বেগ', B: 'ত্বরণ', C: 'দূরত্ব', D: 'সরণ', E: 'বল' },
    correct_answer: 'C',
    solution: 'দূরত্বের কেবল মান আছে, দিক নেই; তাই এটি স্কেলার।',
    subject: 'পদার্থবিজ্ঞান',
    paper: '১ম পত্র',
    chapter: 'ভেক্টর',
  },
  {
    document_id: 'mock-chem-1',
    question: 'পানির সংকেত কোনটি?',
    options: { A: '$CO_2$', B: '$H_2O$', C: '$NaCl$', D: '$O_2$' },
    correct_answer: 'B',
    solution: 'পানির অণুতে দুটি হাইড্রোজেন ও একটি অক্সিজেন পরমাণু থাকে: $H_2O$।',
    subject: 'রসায়ন',
    paper: '১ম পত্র',
    chapter: 'গুণগত রসায়ন',
  },
  {
    document_id: 'mock-math-1',
    question: '$\\int_0^1 x\\,dx$ এর মান কত?',
    options: { A: '$0$', B: '$\\frac{1}{2}$', C: '$1$', D: '$2$' },
    correct_answer: 'B',
    solution: '$\\int_0^1 x\\,dx = \\left[\\frac{x^2}{2}\\right]_0^1 = \\frac12$।',
    subject: 'উচ্চতর গণিত',
    paper: '২য় পত্র',
    chapter: 'যোগজীকরণ',
  },
]

const toPublic = ({ correct_answer: _a, solution: _b, ...rest }) => rest

function catalog() {
  const bySubject = new Map()
  for (const d of DOCS) {
    const s = bySubject.get(d.subject) || new Map()
    const p = s.get(d.paper) || new Map()
    p.set(d.chapter, (p.get(d.chapter) || 0) + 1)
    s.set(d.paper, p)
    bySubject.set(d.subject, s)
  }
  return {
    subjects: [...bySubject].map(([subject, papers]) => ({
      subject,
      count: [...papers.values()].reduce((n, p) => n + [...p.values()].reduce((a, b) => a + b, 0), 0),
      papers: [...papers].map(([paper, chs]) => ({
        paper,
        count: [...chs.values()].reduce((a, b) => a + b, 0),
        chapters: [...chs].map(([chapter, count]) => ({ chapter, count })),
      })),
    })),
  }
}

function test(b) {
  let pool = DOCS.filter((d) => d.subject === b.subject)
  if (b.paper) pool = pool.filter((d) => d.paper === b.paper)
  if (b.chapters?.length) pool = pool.filter((d) => b.chapters.includes(d.chapter))
  if (!pool.length) return { status: 404, data: null }
  const questions = pool.slice(0, b.count).map(toPublic)
  return { status: 200, data: { subject: b.subject, available: pool.length, count: questions.length, questions } }
}

function grade(b) {
  const items = b.answers.map((a) => {
    const d = DOCS.find((x) => x.document_id === a.document_id)
    const status = !a.selected ? 'skipped' : a.selected === d?.correct_answer ? 'correct' : 'wrong'
    return {
      document_id: a.document_id,
      selected: a.selected ?? null,
      correct_answer: d?.correct_answer ?? '',
      status,
      solution: d?.solution ?? null,
      solution_available: Boolean(d?.solution),
    }
  })
  const count = (s) => items.filter((i) => i.status === s).length
  const correct = count('correct')
  const wrong = count('wrong')
  const score = Math.max(0, correct - wrong * (b.negative_mark ?? 0))
  const total = items.length
  return {
    status: 200,
    data: {
      summary: {
        total,
        correct,
        wrong,
        skipped: count('skipped'),
        score,
        max_score: total,
        percentage: total ? Math.round((score / total) * 1000) / 10 : 0,
      },
      items,
    },
  }
}

/** Mimics the upstream endpoints; same `{ status, data }` shape as bankRequest. */
export function mockBank(path, method, body) {
  if (path === '/api/v1/catalog') return { status: 200, data: catalog() }
  if (path === '/api/v1/test' && method === 'POST') return test(body)
  if (path === '/api/v1/test/grade' && method === 'POST') return grade(body)
  if (path === '/api/v1/chat' && method === 'POST') {
    return { status: 200, data: { answer: '[নমুনা] এটি স্থানীয় ডেভেলপমেন্টের নমুনা ব্যাখ্যা।', sources: [] } }
  }
  const m = path.match(/^\/api\/v1\/document\/(.+)$/)
  if (m) {
    const d = DOCS.find((x) => x.document_id === decodeURIComponent(m[1]))
    return d
      ? { status: 200, data: { ...d, solution_available: Boolean(d.solution), language: 'bn' } }
      : { status: 404, data: null }
  }
  return { status: 404, data: null }
}
