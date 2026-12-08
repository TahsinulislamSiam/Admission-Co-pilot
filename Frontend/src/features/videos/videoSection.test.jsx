/**
 * Video section: the five starter lessons that ship with the app, grouped by
 * subject, playable in the YouTube embed.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import i18n from '@/lib/i18n'
import { adminService } from '@/services/adminService'
import { seedVideos } from '@shared/seed/videos'
import { VideoSectionPage } from './pages/VideoSectionPage'

const renderPage = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <VideoSectionPage />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

beforeEach(async () => {
  await i18n.changeLanguage('en')
  vi.restoreAllMocks()
  vi.spyOn(adminService, 'listVideos').mockResolvedValue(seedVideos)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('starter video library', () => {
  it('ships the seeded lessons with real YouTube ids and clean links', () => {
    expect(seedVideos).toHaveLength(14)
    expect(seedVideos.map((v) => v.youtubeId)).toEqual([
      '67B9P3TgKa8',
      'JOYyLwUc8L8',
      '_82obhFXCws',
      'R02DyRfhXtw',
      'iK7aD_GWF8s',
      'EghKTPSrshw',
      '6zYhMgxAsHY',
      'fkWjqr4z8SQ',
      'GTbjmYNs9bs',
      'YpuH2KnOYMg',
      'avqukwFnfM4',
      '52nQYe0G8FU',
      'yT-rPIBs230',
      'ZHp850akuPE',
    ])
    for (const v of seedVideos) {
      expect(v.youtubeId).toMatch(/^[A-Za-z0-9_-]{11}$/)
      expect(v.youtubeUrl).toBe(`https://www.youtube.com/watch?v=${v.youtubeId}`)
      // the share links' tracking parameter must not be stored
      expect(v.youtubeUrl).not.toContain('si=')
      expect(v.title.length).toBeGreaterThan(5)
      expect(['math', 'physics', 'chemistry', 'english', 'gk', 'motivation']).toContain(v.subject)
    }
  })

  it('keeps the two motivational lessons in their own subject', () => {
    const motivation = seedVideos.filter((v) => v.subject === 'motivation')
    expect(motivation.map((v) => v.youtubeId)).toEqual(['yT-rPIBs230', 'ZHp850akuPE'])
  })
})

describe('VideoSectionPage', () => {
  it('lists the starter lessons grouped by subject', async () => {
    const { container } = renderPage()

    expect(await screen.findByText(/ম্যাট্রিক্স ও নির্ণায়ক/)).toBeInTheDocument()
    expect(screen.getByText(/English 2nd Paper Grammar/)).toBeInTheDocument()
    expect(screen.getByText(/পাবলিকে একটা সীট/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Mathematics' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'English' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Motivation' })).toBeInTheDocument()
    // one thumbnail per lesson, straight from YouTube for that id
    const thumbs = [...container.querySelectorAll('img')].map((img) => img.getAttribute('src'))
    expect(thumbs).toHaveLength(seedVideos.length)
    for (const v of seedVideos) {
      expect(thumbs).toContain(`https://i.ytimg.com/vi/${v.youtubeId}/mqdefault.jpg`)
    }
  })

  it('filters by subject', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText(/ম্যাট্রিক্স ও নির্ণায়ক/)

    await user.click(screen.getByRole('button', { name: 'English' }))

    await waitFor(() => expect(screen.queryByText(/ম্যাট্রিক্স ও নির্ণায়ক/)).not.toBeInTheDocument())
    expect(screen.getByText(/English 2nd Paper Grammar/)).toBeInTheDocument()
  })

  it('plays a lesson in the embed and links out to YouTube', async () => {
    const user = userEvent.setup()
    renderPage()
    const card = (await screen.findByText(/বাস্তব কথাবার্তা/)).closest('button')

    await user.click(card)

    const frame = await screen.findByTitle(/বাস্তব কথাবার্তা/)
    expect(frame).toHaveAttribute('src', expect.stringContaining('youtube.com/embed/iK7aD_GWF8s'))
    expect(screen.getByRole('link', { name: /open on youtube/i })).toHaveAttribute(
      'href',
      'https://www.youtube.com/watch?v=iK7aD_GWF8s'
    )
  })

  it('shows the empty state when an admin has removed everything', async () => {
    adminService.listVideos.mockResolvedValue([])
    renderPage()

    expect(await screen.findByText(/no videos yet|No videos/i)).toBeInTheDocument()
  })
})
