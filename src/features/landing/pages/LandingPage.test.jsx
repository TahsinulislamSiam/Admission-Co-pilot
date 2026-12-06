import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import '@/lib/i18n'
import i18n from '@/lib/i18n'
import LandingPage from '@/features/landing/pages/LandingPage'

const renderLanding = () => render(<MemoryRouter><LandingPage /></MemoryRouter>)

describe('LandingPage', () => {
  it('renders the hero heading', () => {
    renderLanding()
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
  })

  it('applies entrance animation classes across the page', () => {
    const { container } = renderLanding()
    for (const cls of [
      'animate-fade-in-up',
      'animate-pop-in',
    ]) {
      expect(container.querySelectorAll(`.${cls}`).length, cls).toBeGreaterThan(0)
    }
  })

  it('links the navbar logo back to the home route', () => {
    renderLanding()
    // The navbar logo is the first link on the page and must target '/'.
    const logo = screen.getAllByRole('link')[0]
    expect(logo.getAttribute('href')).toBe('/')
  })

  it('links the redesigned hero actions to registration and login', () => {
    renderLanding()

    expect(screen.getByRole('link', { name: i18n.t('landing.ctaPrimary') })).toHaveAttribute(
      'href',
      '/register'
    )
    expect(screen.getByRole('link', { name: i18n.t('landing.ctaSecondary') })).toHaveAttribute(
      'href',
      '/login'
    )
  })

  it('scrolls the motivational quotes in a seamless marquee', () => {
    const { container } = renderLanding()

    const band = screen.getByRole('region', { name: i18n.t('landing.quotesLabel') })
    const track = band.querySelector('.animate-marquee')
    expect(track).not.toBeNull()

    // The list is rendered twice so the -50% loop has no visible seam…
    const copies = track.querySelectorAll('ul')
    expect(copies).toHaveLength(2)
    expect(copies[0].querySelectorAll('li').length).toBeGreaterThanOrEqual(3)
    // …and the duplicate is hidden from screen readers.
    expect(copies[1].getAttribute('aria-hidden')).toBe('true')

    expect(container.querySelectorAll('.animate-marquee').length).toBe(1)
  })

  it('offers a dedicated admin login button on the home page', () => {
    renderLanding()
    expect(screen.getByRole('link', { name: /অ্যাডমিন লগইন/ })).toHaveAttribute(
      'href',
      '/admin/login'
    )
  })
})
