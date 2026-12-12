import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { App } from '../../App'
import type { Event, User } from '../../api/types'
import { server } from '../../test/server'

const admin: User = {
  id: 'admin-1',
  name: 'Grace Hopper',
  email: 'admin@test.dev',
  role: 'ADMIN',
  createdAt: '2026-12-01T09:00:00.000Z',
}

const attendee: User = { ...admin, id: 'user-1', name: 'Ada Lovelace', email: 'ada@test.dev', role: 'USER' }

const upcoming: Event = {
  id: 'event-1',
  code: 'SUM-001',
  name: 'Summer Night',
  venue: 'Grand Hall',
  category: 'concert',
  dateTime: '2027-06-01T18:00:00.000Z',
  ticketPrice: 25.5,
  seatsAvailable: 40,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
}

const past: Event = {
  ...upcoming,
  id: 'event-2',
  code: 'WIN-002',
  name: 'Winter Gala',
  venue: 'City Hall',
  dateTime: '2020-12-24T19:00:00.000Z',
  seatsAvailable: 12,
}

function renderAdmin(path: string, user: User = admin) {
  localStorage.setItem('turnstile.token', 'admin-token')
  server.use(http.get('*/api/auth/me', () => HttpResponse.json({ user })))
  window.history.pushState({}, '', path)
  return render(<App />)
}

function listHandler(events: () => Event[]) {
  return http.get('*/api/events', () => HttpResponse.json({ events: events() }))
}

describe('AdminEventsPage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('sends a normal user back to the programme', async () => {
    server.use(listHandler(() => [upcoming]))

    renderAdmin('/admin/events', attendee)

    expect(await screen.findByRole('heading', { name: "What's on" })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Manage events' })).not.toBeInTheDocument()
  })

  it('lists upcoming and past events for an admin', async () => {
    server.use(listHandler(() => [upcoming, past]))

    renderAdmin('/admin/events')

    expect(await screen.findByRole('heading', { name: 'Manage events' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Summer Night' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Winter Gala' })).toBeInTheDocument()
    expect(screen.getByText(/Past/)).toBeInTheDocument()
    expect(screen.getByText('40 seats')).toBeInTheDocument()
  })

  it('validates and posts a new event once', async () => {
    const browser = userEvent.setup()
    let posted = 0
    let body: Record<string, unknown> | null = null

    server.use(
      listHandler(() => [upcoming]),
      http.post('*/api/events', async ({ request }) => {
        posted += 1
        body = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({ event: upcoming }, { status: 201 })
      }),
    )

    renderAdmin('/admin/events/new')

    await browser.click(await screen.findByRole('button', { name: 'Create event' }))

    expect(await screen.findByText('Event code is required')).toBeInTheDocument()
    expect(screen.getByText('Event name is required')).toBeInTheDocument()
    expect(posted).toBe(0)

    await browser.type(screen.getByLabelText('Event code'), 'AUT-003')
    await browser.type(screen.getByLabelText('Event name'), 'Autumn Sessions')
    await browser.type(screen.getByLabelText('Venue'), 'The Warehouse')
    await browser.type(screen.getByLabelText('Category'), 'concert')
    fireEvent.change(screen.getByLabelText('Date and time'), {
      target: { value: '2027-10-03T19:30' },
    })
    await browser.type(screen.getByLabelText('Ticket price'), '30')
    await browser.type(screen.getByLabelText('Seats'), '80')

    await browser.click(screen.getByRole('button', { name: 'Create event' }))

    await waitFor(() => expect(posted).toBe(1))
    expect(body).toMatchObject({
      code: 'AUT-003',
      name: 'Autumn Sessions',
      venue: 'The Warehouse',
      category: 'concert',
      dateTime: '2027-10-03T19:30:00.000Z',
      ticketPrice: 30,
      seatsAvailable: 80,
    })
    expect(await screen.findByRole('heading', { name: 'Manage events' })).toBeInTheDocument()
  })

  it('preloads an event and saves edits with PUT', async () => {
    const browser = userEvent.setup()
    let updated = 0
    let body: Record<string, unknown> | null = null

    server.use(
      listHandler(() => [upcoming]),
      http.get('*/api/events/event-1', () => HttpResponse.json({ event: upcoming })),
      http.put('*/api/events/event-1', async ({ request }) => {
        updated += 1
        body = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({ event: { ...upcoming, name: 'Summer Night Encore' } })
      }),
    )

    renderAdmin('/admin/events/event-1/edit')

    const name = await screen.findByLabelText('Event name')
    await waitFor(() => expect(name).toHaveValue('Summer Night'))
    expect(screen.getByLabelText('Event code')).toHaveValue('SUM-001')
    expect(screen.getByLabelText('Date and time')).toHaveValue('2027-06-01T18:00')

    await browser.clear(name)
    await browser.type(name, 'Summer Night Encore')
    await browser.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(updated).toBe(1))
    expect(body).toMatchObject({ name: 'Summer Night Encore', code: 'SUM-001' })
  })

  it('deletes an event after confirmation and removes its row', async () => {
    const browser = userEvent.setup()
    let events = [upcoming, past]
    let deleted = 0

    server.use(
      listHandler(() => events),
      http.delete('*/api/events/event-2', () => {
        deleted += 1
        events = events.filter((event) => event.id !== 'event-2')
        return HttpResponse.json({ message: 'Event deleted' })
      }),
    )

    renderAdmin('/admin/events')

    const row = (await screen.findByRole('heading', { name: 'Winter Gala' })).closest('article')!
    await browser.click(within(row).getByRole('button', { name: /delete/i }))
    expect(screen.getByRole('heading', { name: /delete event/i })).toBeInTheDocument()

    await browser.click(screen.getByRole('button', { name: 'Delete event' }))

    await waitFor(() => expect(deleted).toBe(1))
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Winter Gala' })).not.toBeInTheDocument(),
    )
  })

  it('keeps the delete dialog open with the conflict message when bookings exist', async () => {
    const browser = userEvent.setup()

    server.use(
      listHandler(() => [upcoming]),
      http.delete('*/api/events/event-1', () =>
        HttpResponse.json(
          {
            error: {
              code: 'EVENT_HAS_BOOKINGS',
              message: 'Cannot delete an event that has bookings',
            },
          },
          { status: 409 },
        ),
      ),
    )

    renderAdmin('/admin/events')

    const row = (await screen.findByRole('heading', { name: 'Summer Night' })).closest('article')!
    await browser.click(within(row).getByRole('button', { name: /delete/i }))
    await browser.click(screen.getByRole('button', { name: 'Delete event' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Cannot delete an event that has bookings',
    )
    expect(screen.getByRole('heading', { name: /delete event/i })).toBeInTheDocument()
  })

  it('validates seat increments and posts a whole number', async () => {
    const browser = userEvent.setup()
    let posted = 0
    let body: Record<string, unknown> | null = null

    server.use(
      listHandler(() => [upcoming]),
      http.post('*/api/events/event-1/add-seats', async ({ request }) => {
        posted += 1
        body = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({ event: { ...upcoming, seatsAvailable: 45 } })
      }),
    )

    renderAdmin('/admin/events')

    const row = (await screen.findByRole('heading', { name: 'Summer Night' })).closest('article')!
    await browser.click(within(row).getByRole('button', { name: /add seats to summer night/i }))

    const input = screen.getByLabelText('Seats to add')
    await browser.clear(input)
    await browser.type(input, '0')
    await browser.click(screen.getByRole('button', { name: 'Add seats' }))

    expect(await screen.findByText('Add at least one seat')).toBeInTheDocument()
    expect(posted).toBe(0)

    await browser.clear(input)
    await browser.type(input, '5')
    await browser.click(screen.getByRole('button', { name: 'Add seats' }))

    await waitFor(() => expect(posted).toBe(1))
    expect(body).toEqual({ seats: 5 })
  })
})
