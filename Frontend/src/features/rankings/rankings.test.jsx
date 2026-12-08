/**
 * Rankings section: the student page lists positions per category with the
 * source behind them; the admin page adds, edits and removes rows.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import i18n from '@/lib/i18n'
import { rankingService } from '@/services/rankingService'
import { RankingsPage } from './pages/RankingsPage'
import { AdminRankingsPage } from '@/features/admin/pages/AdminRankingsPage'

vi.mock('@/services/rankingService', () => ({
  rankingService: { list: vi.fn(), qs: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}))

const rows = [
  {
    id: 'r1',
    university: 'University of Dhaka',
    shortName: 'DU',
    category: 'public',
    city: 'Dhaka',
    nationalRank: 1,
    worldRank: 691,
    score: 82,
    year: 2026,
    source: 'QS World University Rankings',
    sourceUrl: 'https://www.topuniversities.com/',
    notes: null,
  },
  {
    id: 'r2',
    university: 'North South University',
    shortName: 'NSU',
    category: 'private',
    city: 'Bashundhara, Dhaka',
    nationalRank: 1,
    worldRank: null,
    score: null,
    year: 2026,
    source: 'Shortlist',
    sourceUrl: null,
    notes: null,
  },
]

const renderPage = (ui) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  )
}

beforeEach(async () => {
  vi.clearAllMocks()
  await i18n.changeLanguage('en')
  rankingService.list.mockResolvedValue(rows)
  rankingService.qs.mockResolvedValue({ results: [] })
  rankingService.create.mockResolvedValue({ id: 'r3' })
  rankingService.update.mockResolvedValue({ id: 'r1' })
  rankingService.remove.mockResolvedValue({ deleted: true })
})

describe('RankingsPage', () => {
  it('lists every university with its position, category and source', async () => {
    renderPage(<RankingsPage />)

    expect(await screen.findByText('University of Dhaka')).toBeInTheDocument()
    expect(screen.getByText('North South University')).toBeInTheDocument()
    expect(screen.getByText('World #691')).toBeInTheDocument()
    // a position is shown once per university, top-3 styling included
    expect(screen.getAllByText('1')).toHaveLength(2)
    expect(screen.getAllByText('Public').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Private').length).toBeGreaterThan(0)
    // the honest source note is always visible
    expect(screen.getByText('How to read this list')).toBeInTheDocument()
  })

  it('asks the API for one category when a filter chip is clicked', async () => {
    const user = userEvent.setup()
    renderPage(<RankingsPage />)
    await screen.findByText('University of Dhaka')

    await user.click(screen.getByRole('button', { name: 'Private' }))

    await waitFor(() => expect(rankingService.list).toHaveBeenCalledWith('private'))
  })

  it('shows the empty state when nothing is published', async () => {
    rankingService.list.mockResolvedValue([])
    renderPage(<RankingsPage />)

    expect(await screen.findByText('No rankings published yet')).toBeInTheDocument()
  })
})

describe('RankingsPage with the QS feed', () => {
  const qsPayload = {
    source: 'qs',
    label: 'QS World University Rankings 2027',
    edition: 2027,
    sourceUrl: 'https://www.topuniversities.com/world-university-rankings?countries=bd',
    checkedAt: new Date(Date.now() - 3 * 3600e3).toISOString(),
    counts: { ranked: 2, matched: 2, unmatched: 0 },
    results: [
      {
        id: 'qs-1',
        university: 'University of Dhaka',
        shortName: 'DU',
        universityId: 'du',
        category: 'public',
        city: 'Dhaka',
        nationalRank: 1,
        qsRank: 600,
        qsBand: '=600',
        score: 28.3,
        sourceUrl: 'https://www.topuniversities.com/universities/university-dhaka',
      },
      {
        id: 'qs-2',
        university: 'North South University',
        shortName: 'NSU',
        universityId: 'nsu',
        category: 'private',
        city: 'Dhaka',
        nationalRank: 3,
        qsRank: 901,
        qsBand: '901-950',
        score: null,
        sourceUrl: 'https://www.topuniversities.com/universities/north-south-university',
      },
    ],
    error: null,
  }

  it('shows the QS edition, band and freshness instead of the stored table', async () => {
    rankingService.qs.mockResolvedValue(qsPayload)
    renderPage(<RankingsPage />)

    expect(await screen.findByText(/QS World University Rankings 2027/)).toBeInTheDocument()
    expect(screen.getByText('World =600')).toBeInTheDocument()
    expect(screen.getByText('World 901-950')).toBeInTheDocument()
    expect(screen.getByText(/3 hours ago/)).toBeInTheDocument()
    expect(screen.getByText('28.3/100')).toBeInTheDocument()
    // the stored scratch list is not shown when QS answered
    expect(screen.queryByText('How to read this list')).not.toBeInTheDocument()
  })

  it('still filters by category on the QS rows', async () => {
    rankingService.qs.mockResolvedValue(qsPayload)
    const user = userEvent.setup()
    renderPage(<RankingsPage />)
    await screen.findByText('University of Dhaka')

    await user.click(screen.getByRole('button', { name: 'Private' }))

    await waitFor(() => expect(screen.queryByText('University of Dhaka')).not.toBeInTheDocument())
    expect(screen.getByText('North South University')).toBeInTheDocument()
  })

  it('falls back to the stored list when QS returns nothing', async () => {
    rankingService.qs.mockResolvedValue({ results: [], error: 'HTTP 403' })
    renderPage(<RankingsPage />)

    expect(await screen.findByText('How to read this list')).toBeInTheDocument()
    expect(await screen.findByText('World #691')).toBeInTheDocument()
  })
})

describe('AdminRankingsPage', () => {
  it('adds a ranking with the typed position', async () => {
    const user = userEvent.setup()
    renderPage(<AdminRankingsPage />)
    await screen.findByRole('heading', { name: 'University Rankings' })

    await user.type(screen.getByLabelText('University'), 'Bangladesh University of Engineering and Technology')
    await user.type(screen.getByLabelText('Position in its list'), '2')
    await user.type(screen.getByLabelText('Source name'), 'QS')
    await user.click(screen.getByRole('button', { name: 'Add ranking' }))

    await waitFor(() =>
      expect(rankingService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          university: 'Bangladesh University of Engineering and Technology',
          nationalRank: '2',
          source: 'QS',
          category: 'public',
        })
      )
    )
  })

  it('removes a row', async () => {
    const user = userEvent.setup()
    renderPage(<AdminRankingsPage />)
    const row = (await screen.findByText('University of Dhaka')).closest('li')

    await user.click(within(row).getByRole('button', { name: 'Remove' }))

    await waitFor(() => expect(rankingService.remove).toHaveBeenCalledWith('r1'))
  })

  it('loads a row into the form for editing and saves it', async () => {
    const user = userEvent.setup()
    renderPage(<AdminRankingsPage />)
    const row = (await screen.findByText('University of Dhaka')).closest('li')

    await user.click(within(row).getByRole('button', { name: 'Edit' }))
    const position = screen.getByLabelText('Position in its list')
    expect(position).toHaveValue(1)

    await user.clear(position)
    await user.type(position, '3')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() =>
      expect(rankingService.update).toHaveBeenCalledWith(
        'r1',
        expect.objectContaining({ nationalRank: '3' })
      )
    )
  })
})
