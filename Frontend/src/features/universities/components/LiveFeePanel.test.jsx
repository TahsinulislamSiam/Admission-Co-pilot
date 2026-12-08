import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18n from '@/lib/i18n'
import { universityService } from '@/services/universityService'
import LiveFeePanel from './LiveFeePanel'

/**
 * Live fee check panel: it must show what the university's own page said, and be
 * equally clear when nothing could be read (no invented numbers).
 */

const renderPanel = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <LiveFeePanel uniId="aiub" />
    </QueryClientProvider>
  )
}

beforeEach(async () => {
  await i18n.changeLanguage('en')
  vi.restoreAllMocks()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('LiveFeePanel', () => {
  it('lists the live programmes with per-credit and total, plus the source link', async () => {
    vi.spyOn(universityService, 'liveFee').mockResolvedValue({
      id: 'aiub',
      status: 'live',
      label: 'AIUB',
      sourceUrl: 'https://english.aiub.edu/tuition-fee',
      checkedAt: new Date(Date.now() - 2 * 3600e3).toISOString(),
      currency: 'BDT',
      programs: [
        { name: 'B.Sc. in Computer Science and Engineering', perCredit: 8500, total: null },
        { name: 'Bachelor of Business Administration', perCredit: 8000, total: null },
      ],
      summary: { programCount: 2, perCreditMin: 8000, perCreditMax: 8500, totalMin: null, totalMax: null },
      note: null,
      error: null,
    })

    renderPanel()

    expect(await screen.findByText('Live')).toBeInTheDocument()
    expect(screen.getByText('B.Sc. in Computer Science and Engineering')).toBeInTheDocument()
    expect(screen.getByText('৳8,500')).toBeInTheDocument()
    expect(screen.getByText(/2 hours ago/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /official fee page/i })).toHaveAttribute(
      'href',
      'https://english.aiub.edu/tuition-fee'
    )
  })

  it('shows the fallback message and the official link when the page cannot be read', async () => {
    vi.spyOn(universityService, 'liveFee').mockResolvedValue({
      id: 'nsu',
      status: 'manual',
      label: 'North South University',
      sourceUrl: 'https://www.northsouth.edu/admissions/tuition-fees/',
      checkedAt: null,
      currency: 'BDT',
      programs: [],
      summary: { programCount: 0, perCreditMin: null, perCreditMax: null, totalMin: null, totalMax: null },
      note: 'The site blocks automated readers, so this figure is the stored estimate.',
      error: null,
    })

    renderPanel()

    expect(await screen.findByText('Official page only')).toBeInTheDocument()
    expect(screen.getByText(/stored estimate/i)).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /official fee page/i })).toBeInTheDocument()
  })

  it('re-checks on demand', async () => {
    const spy = vi.spyOn(universityService, 'liveFee').mockResolvedValue({
      id: 'aiub',
      status: 'live',
      label: 'AIUB',
      sourceUrl: 'https://english.aiub.edu/tuition-fee',
      checkedAt: new Date().toISOString(),
      currency: 'BDT',
      programs: [{ name: 'BBA', perCredit: 8000, total: null }],
      summary: { programCount: 1, perCreditMin: 8000, perCreditMax: 8000, totalMin: null, totalMax: null },
      note: null,
      error: null,
    })

    renderPanel()
    await screen.findByText('BBA')
    expect(spy).toHaveBeenCalledTimes(1)

    await userEvent.click(screen.getByRole('button', { name: /check the fee page again/i }))
    await waitFor(() => expect(spy.mock.calls.length).toBeGreaterThan(1))
  })
})
