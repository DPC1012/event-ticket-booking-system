import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../../auth/AuthContext'
import type { Event } from '../../api/types'
import { server } from '../../test/server'
import { ToastProvider } from '../../components/ToastProvider'
import { BookDialog } from './BookDialog'

const event: Event = {
  id: 'event-1',
  code: 'SUM-001',
  name: 'Summer Night',
  venue: 'Grand Hall',
  category: 'concert',
  dateTime: '2027-06-01T18:00:00.000Z',
  ticketPrice: 25.5,
  seatsAvailable: 10,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
}

function renderDialog(onClose = vi.fn()) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <MemoryRouter>
          <ToastProvider>
            <BookDialog event={event} onClose={onClose} />
          </ToastProvider>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  )

  return { onClose }
}

const seatsInput = () => screen.getByLabelText('Number of seats')
const submitButton = () => screen.getByRole('button', { name: /book \d+ seats?/i })

describe('BookDialog', () => {
  it('opens with one seat and the matching total', async () => {
    renderDialog()

    expect(await screen.findByRole('heading', { name: /Summer Night/ })).toBeInTheDocument()
    expect(seatsInput()).toHaveValue(1)
    expect(screen.getByText('Total $25.50')).toBeInTheDocument()
    await waitFor(() => expect(seatsInput()).toHaveFocus())
  })

  it('recalculates the total when the quantity changes', async () => {
    const browser = userEvent.setup()
    renderDialog()

    await browser.clear(seatsInput())
    await browser.type(seatsInput(), '4')

    expect(await screen.findByText('Total $102.00')).toBeInTheDocument()
  })

  it('books once, closes, and announces success', async () => {
    const browser = userEvent.setup()
    let posted = 0
    let body: unknown = null

    server.use(
      http.post('*/api/events/event-1/book', async ({ request }) => {
        posted += 1
        body = await request.json()
        return HttpResponse.json(
          {
            booking: {
              id: 'booking-1',
              userId: 'user-1',
              eventId: event.id,
              tickets: 2,
              totalPrice: 51,
              bookedAt: '2026-12-12T10:00:00.000Z',
              status: 'CONFIRMED',
              event,
            },
          },
          { status: 201 },
        )
      }),
    )

    const { onClose } = renderDialog()

    await browser.clear(seatsInput())
    await browser.type(seatsInput(), '2')
    await browser.click(submitButton())

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
    expect(posted).toBe(1)
    expect(body).toEqual({ tickets: 2 })
    expect(await screen.findByText('Booked 2 seats for Summer Night.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View your tickets' })).toHaveAttribute(
      'href',
      '/bookings',
    )
  })

  it('keeps the dialog open and shows the server message when seats run out', async () => {
    const browser = userEvent.setup()

    server.use(
      http.post('*/api/events/event-1/book', () =>
        HttpResponse.json(
          { error: { code: 'INSUFFICIENT_SEATS', message: 'Not enough seats available' } },
          { status: 409 },
        ),
      ),
    )

    const { onClose } = renderDialog()

    await browser.click(submitButton())

    expect(await screen.findByRole('alert')).toHaveTextContent('Not enough seats available')
    expect(onClose).not.toHaveBeenCalled()
    expect(seatsInput()).toHaveValue(1)
  })

  it('refuses a quantity below one without calling the API', async () => {
    const browser = userEvent.setup()
    let posted = 0

    server.use(
      http.post('*/api/events/event-1/book', () => {
        posted += 1
        return HttpResponse.json({ booking: {} }, { status: 201 })
      }),
    )

    renderDialog()

    await browser.clear(seatsInput())
    await browser.type(seatsInput(), '0')

    expect(await screen.findByText('Book at least one seat')).toBeInTheDocument()
    expect(submitButton()).toBeDisabled()
    expect(posted).toBe(0)
  })

  it('refuses a fractional quantity without calling the API', async () => {
    const browser = userEvent.setup()
    let posted = 0

    server.use(
      http.post('*/api/events/event-1/book', () => {
        posted += 1
        return HttpResponse.json({ booking: {} }, { status: 201 })
      }),
    )

    renderDialog()

    await browser.clear(seatsInput())
    await browser.type(seatsInput(), '1.5')

    expect(await screen.findByText('Choose a whole number of seats')).toBeInTheDocument()
    expect(submitButton()).toBeDisabled()
    expect(posted).toBe(0)
  })

  it('blocks an over-limit quantity in the field and disables submit', async () => {
    const browser = userEvent.setup()
    let posted = 0

    server.use(
      http.post('*/api/events/event-1/book', () => {
        posted += 1
        return HttpResponse.json({ booking: {} }, { status: 201 })
      }),
    )

    renderDialog()

    await browser.clear(seatsInput())
    await browser.type(seatsInput(), '11')

    expect(await screen.findByText('Only 10 seats left.')).toBeInTheDocument()
    expect(submitButton()).toBeDisabled()
    expect(posted).toBe(0)
  })

  it('shows a dash total while the quantity is invalid', async () => {
    const browser = userEvent.setup()
    renderDialog()

    await browser.clear(seatsInput())

    expect(await screen.findByText('Total —')).toBeInTheDocument()
  })

  it('traps tab focus and closes on Escape', async () => {
    const browser = userEvent.setup()
    const { onClose } = renderDialog()

    await waitFor(() => expect(seatsInput()).toHaveFocus())

    submitButton().focus()
    await browser.tab()
    expect(seatsInput()).toHaveFocus()

    await browser.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
