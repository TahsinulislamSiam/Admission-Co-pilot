/**
 * Written exam section: the paper list, the questions, and uploading a scanned
 * PDF answer sheet. Writing happens on paper — the page only collects the file.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import i18n from '@/lib/i18n'
import { writtenService } from '@/services/writtenService'
import { writtenPapersSeed } from '@shared/seed/writtenExams'
import { WrittenExamsPage } from './pages/WrittenExamsPage'
import { WrittenPaperPage } from './pages/WrittenPaperPage'

const physics = writtenPapersSeed[0]

const paperSummary = {
  id: physics.id,
  title: physics.title,
  subject: physics.subject,
  paper: physics.paper,
  instructions: physics.instructions,
  durationMin: physics.durationMin,
  questionCount: physics.questions.length,
  totalMarks: physics.questions.reduce((sum, q) => sum + q.marks, 0),
  submission: null,
}

const renderList = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <WrittenExamsPage />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

const renderPaper = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[`/app/written-exams/${physics.id}`]}>
        <Routes>
          <Route path="/app/written-exams/:id" element={<WrittenPaperPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  )
}

/** A file that starts with the PDF signature, like a real scan. */
const pdfFile = (name = 'answers.pdf') =>
  new File(['%PDF-1.4\n%fake answer sheet\n'], name, { type: 'application/pdf' })

beforeEach(async () => {
  await i18n.changeLanguage('en')
  vi.restoreAllMocks()
  vi.spyOn(writtenService, 'papers').mockResolvedValue([paperSummary])
  vi.spyOn(writtenService, 'paper').mockResolvedValue({
    ...paperSummary,
    questions: physics.questions,
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('WrittenExamsPage', () => {
  it('lists the papers with their question and mark counts', async () => {
    renderList()

    expect(await screen.findByText(physics.title)).toBeInTheDocument()
    expect(screen.getByText('3 questions')).toBeInTheDocument()
    expect(screen.getByText('30 marks total')).toBeInTheDocument()
    expect(screen.getByText('Not submitted')).toBeInTheDocument()
    // the three-step explanation is always visible
    expect(screen.getByText(/Scan all pages into one PDF/i)).toBeInTheDocument()
  })

  it('shows the review result once the sheet has been marked', async () => {
    writtenService.papers.mockResolvedValue([
      {
        ...paperSummary,
        submission: {
          id: 'ws-1',
          status: 'reviewed',
          marksAwarded: 24,
          maxMarks: 30,
          fileName: 'answers.pdf',
        },
      },
    ])
    renderList()

    expect(await screen.findByText('Reviewed: 24 / 30')).toBeInTheDocument()
    expect(screen.getByText('Reviewed')).toBeInTheDocument()
  })

  it('shows the empty state when no paper is published', async () => {
    writtenService.papers.mockResolvedValue([])
    renderList()

    expect(await screen.findByText('No written papers yet')).toBeInTheDocument()
  })
})

describe('WrittenPaperPage', () => {
  it('shows every written question with its marks', async () => {
    renderPaper()

    expect(await screen.findByText(physics.title)).toBeInTheDocument()
    for (const q of physics.questions) {
      expect(screen.getByText(new RegExp(q.prompt.slice(0, 40).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))).toBeInTheDocument()
    }
    expect(screen.getAllByText('10 marks').length).toBeGreaterThan(0)
  })

  it('uploads the chosen PDF to the API', async () => {
    const upload = vi.spyOn(writtenService, 'upload').mockResolvedValue({ id: 'ws-1' })
    const user = userEvent.setup()
    renderPaper()
    await screen.findByText(physics.title)

    await user.upload(screen.getByLabelText('Answer sheet (PDF)'), pdfFile())
    await user.type(screen.getByLabelText(/Note for the reviewer/i), 'Handwritten, 4 pages')
    await user.click(screen.getByRole('button', { name: /Upload answer sheet/i }))

    await waitFor(() => expect(upload).toHaveBeenCalledTimes(1))
    const [paperId, file, note] = upload.mock.calls[0]
    expect(paperId).toBe(physics.id)
    expect(file.name).toBe('answers.pdf')
    expect(note).toBe('Handwritten, 4 pages')
  })

  it('refuses a file that is not a PDF before calling the API', async () => {
    const upload = vi.spyOn(writtenService, 'upload').mockResolvedValue({})
    const user = userEvent.setup()
    renderPaper()
    await screen.findByText(physics.title)

    const txt = new File(['not a pdf'], 'notes.txt', { type: 'text/plain' })
    await user.upload(screen.getByLabelText('Answer sheet (PDF)'), txt)

    // The picker refuses it, so the button never enables and the API is untouched.
    expect(screen.getByRole('button', { name: /Upload answer sheet/i })).toBeDisabled()
    await waitFor(() => expect(upload).not.toHaveBeenCalled())
    expect(screen.queryByText(/notes\.txt/)).not.toBeInTheDocument()
  })

  it('shows an uploaded sheet with its review and download action', async () => {
    writtenService.paper.mockResolvedValue({
      ...paperSummary,
      questions: physics.questions,
      submission: {
        id: 'ws-9',
        status: 'reviewed',
        fileName: 'physics-answers.pdf',
        marksAwarded: 24,
        maxMarks: 30,
        feedback: 'Good working; units missing in Q2.',
        updatedAt: new Date().toISOString(),
      },
    })
    renderPaper()

    expect(await screen.findByText('physics-answers.pdf')).toBeInTheDocument()
    expect(screen.getByText('Reviewed: 24 / 30')).toBeInTheDocument()
    expect(screen.getByText('Good working; units missing in Q2.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /View my sheet/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Replace answer sheet/i })).toBeInTheDocument()
  })
})
