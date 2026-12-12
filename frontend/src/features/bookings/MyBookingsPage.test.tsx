import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, HttpResponse, http } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { App } from '../../App'
import type { Booking, BookingStatus, Event, User } from '../../api/types'
import { server } from '../../test/server'

const user: User = {
  id: 'user-1',
  name: 'Ada Lovelace',
  email: 'ada@test.dev',
  role: 'USER',
  createdAt: '2026-12-12T10:00:00.000Z',
}

const summerEvent: Event = {
  id: 'event-1',
  code: 'SUM-001',
  name: 'Summer Night',
  venue: 'Grand Hall',
  category: 'concert',
  dateTime: '2027-06-01T18:00:00.000Z',
  ticketPrice: 25.5,
  seatsAvailable: 8,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
}

const talkEvent: Event = {
  ...summerEvent,
  id: 'event-2',
  code: 'TAL-014',
  name: 'Designing for Everyone',
  venue: 'City Hall',
  category: 'conference',
  ticketPrice: 40,
  seatsAvailable: 4,
}

const confirmedBooking: Booking = {
  id: 'booking-1',
  userId: user.id,
  eventId: summerEvent.id,
  tickets: 2,
  totalPrice: 51,
  bookedAt: '2026-12-10T09:30:00.000Z',
  status: 'CONFIRMED',
  event: summerEvent,
}

const cancelledBooking: Booking = {
  id: 'booking-2',
  userId: user.id,
  eventId: talkEvent.id,
  tickets: 1,
  totalPrice: 40,
  bookedAt: '2026-12-08T11:00:00.000Z',
  status: 'CANCELLED',
  event: talkEvent,
}

function renderBookings() {
  localStorage.setItem('turnstile.token', 'session-token')
  server.use(http.get('*/api/auth/me', () => HttpResponse.json({ user })))
  window.history.pushState({}, '', '/bookings')
  return render(<App />)
}

describe('MyBookingsPage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('shows a loading skeleton first', async () => {
    server.use(
      http.get('*/api/bookings/me', async () => {
        await delay(200)
        return HttpResponse.json({ bookings: [] })
      }),
    )

    renderBookings()

    expect(await screen.findByRole('status', { name: 'Loading bookings' })).toBeInTheDocument()
    expect(await screen.findByText(/You haven't booked anything yet/)).toBeInTheDocument()
  })

  it('renders the booking history with statuses', async () => {
    server.use(
      http.get('*/api/bookings/me', () =>
        HttpResponse.json({ bookings: [confirmedBooking, cancelledBooking] }),
      ),
    )

    renderBookings()

    expect(await screen.findByRole('heading', { name: 'Summer Night' })).toBeInTheDocument()
    expect(screen.getByText(/2 tickets/)).toBeInTheDocument()
    expect(screen.getByText('$51.00')).toBeInTheDocument()
    expect(screen.getByText(/Confirmed/)).toBeInTheDocument()
    expect(screen.getByText('Cancelled')).toBeInTheDocument()
    expect(screen.getByText('Designing for Everyone')).toBeInTheDocument()
    expect(screen.getAllByRole('article')).toHaveLength(2)
  })

  it('only offers cancellation for confirmed, future bookings', async () => {
    server.use(
      http.get('*/api/bookings/me', () =>
        HttpResponse.json({ bookings: [confirmedBooking, cancelledBooking] }),
      ),
    )

    renderBookings()

    const cards = await screen.findAllByRole('article')
    const current = cards.find((card) => within(card).queryByText('Summer Night'))
    const voided = cards.find((card) => within(card).queryByText('Designing for Everyone'))

    expect(current && within(current).getByRole('button', { name: /cancel/i })).toBeEnabled()
    expect(voided && within(voided).queryByRole('button', { name: /cancel/i })).toBeNull()
  })

  it('cancels once after confirmation and updates the status', async () => {
    const browser = userEvent.setup()
    let posted = 0
    let status: BookingStatus = 'CONFIRMED'

    server.use(
      http.get('*/api/bookings/me', () =>
        HttpResponse.json({ bookings: [{ ...confirmedBooking, status }] }),
      ),
      http.post('*/api/bookings/booking-1/cancel', () => {
        posted += 1
        status = 'CANCELLED'
        return HttpResponse.json({ booking: { ...confirmedBooking, status: 'CANCELLED' } })
      }),
    )

    renderBookings()

    await browser.click(await screen.findByRole('button', { name: /cancel/i }))
    expect(screen.getByRole('heading', { name: /cancel this booking/i })).toBeInTheDocument()

    await browser.click(screen.getByRole('button', { name: /yes, cancel booking/i }))

    expect(await screen.findByText('Cancelled')).toBeInTheDocument()
    expect(posted).toBe(1)
    expect(await screen.findByText('Booking cancelled.')).toBeInTheDocument()
  })

  it('keeps the confirmation open and shows a server conflict', async () => {
    const browser = userEvent.setup()

    server.use(
      http.get('*/api/bookings/me', () =>
        HttpResponse.json({ bookings: [confirmedBooking] }),
      ),
      http.post('*/api/bookings/booking-1/cancel', () =>
        HttpResponse.json(
          { error: { code: 'EVENT_STARTED', message: 'This event has already started' } },
          { status: 409 },
        ),
      ),
    )

    renderBookings()

    await browser.click(await screen.findByRole('button', { name: /cancel/i }))
    await browser.click(screen.getByRole('button', { name: /yes, cancel booking/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent('This event has already started')
    expect(screen.getByRole('heading', { name: /cancel this booking/i })).toBeInTheDocument()
  })

  it('shows an error state when the history cannot load', async () => {
    server.use(
      http.get('*/api/bookings/me', () =>
        HttpResponse.json(
          { error: { code: 'INTERNAL_ERROR', message: 'Could not load bookings.' } },
          { status: 500 },
        ),
      ),
    )

    renderBookings()

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load bookings.')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})
