import axe from 'axe-core'
import { render, screen } from '@testing-library/react'
import { HttpResponse, http } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { App } from '../App'
import type { Booking, Event, User } from '../api/types'
import { server } from './server'

const user: User = {
  id: 'user-1',
  name: 'Ada Lovelace',
  email: 'ada@test.dev',
  role: 'USER',
  createdAt: '2026-12-12T10:00:00.000Z',
}

const admin: User = { ...user, id: 'admin-1', name: 'Grace Hopper', role: 'ADMIN' }

const event: Event = {
  id: 'event-1',
  code: 'SUM-001',
  name: 'Summer Night',
  venue: 'Grand Hall',
  category: 'concert',
  dateTime: '2027-06-01T18:00:00.000Z',
  ticketPrice: 25.5,
  seatsAvailable: 12,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
}

const booking: Booking = {
  id: 'booking-1',
  userId: user.id,
  eventId: event.id,
  tickets: 2,
  totalPrice: 51,
  bookedAt: '2026-12-10T09:30:00.000Z',
  status: 'CONFIRMED',
  event,
}

async function expectNoViolations() {
  const results = await axe.run(document.body, {
    rules: {
      'color-contrast': { enabled: false },
    },
  })

  const violations = results.violations.map(
    (violation) =>
      `${violation.id}: ${violation.help} -> ${violation.nodes
        .map((node) => node.target.join(' '))
        .join(' | ')}`,
  )

  expect(violations).toEqual([])
}

function renderAt(path: string, signedInUser: User | null) {
  if (signedInUser) {
    localStorage.setItem('turnstile.token', 'session-token')
    server.use(http.get('*/api/auth/me', () => HttpResponse.json({ user: signedInUser })))
  }
  window.history.pushState({}, '', path)
  return render(<App />)
}

describe('accessibility', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('login page has no axe violations', async () => {
    renderAt('/login', null)

    await screen.findByRole('heading', { name: 'Sign in' })
    await expectNoViolations()
  })

  it('register page has no axe violations', async () => {
    renderAt('/register', null)

    await screen.findByRole('heading', { name: 'Create account' })
    await expectNoViolations()
  })

  it('events dashboard has no axe violations', async () => {
    server.use(http.get('*/api/events', () => HttpResponse.json({ events: [event] })))
    renderAt('/', user)

    await screen.findByRole('heading', { name: 'Summer Night' })
    await expectNoViolations()
  })

  it('my bookings page has no axe violations', async () => {
    server.use(http.get('*/api/bookings/me', () => HttpResponse.json({ bookings: [booking] })))
    renderAt('/bookings', user)

    await screen.findByRole('heading', { name: 'Summer Night' })
    await expectNoViolations()
  })

  it('admin events page has no axe violations', async () => {
    server.use(http.get('*/api/events', () => HttpResponse.json({ events: [event] })))
    renderAt('/admin/events', admin)

    await screen.findByRole('heading', { name: 'Summer Night' })
    await expectNoViolations()
  })
})
