import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, HttpResponse, http } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { App } from '../../App'
import type { Event, User } from '../../api/types'
import { server } from '../../test/server'

const user: User = {
  id: 'user-1',
  name: 'Ada Lovelace',
  email: 'ada@test.dev',
  role: 'USER',
  createdAt: '2026-12-12T10:00:00.000Z',
}

const events: Event[] = [
  {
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
  },
  {
    id: 'event-2',
    code: 'TAL-014',
    name: 'Designing for Everyone',
    venue: 'City Hall',
    category: 'conference',
    dateTime: '2027-07-11T09:00:00.000Z',
    ticketPrice: 50,
    seatsAvailable: 0,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
]

function renderDashboard() {
  localStorage.setItem('turnstile.token', 'session-token')
  server.use(http.get('*/api/auth/me', () => HttpResponse.json({ user })))
  window.history.pushState({}, '', '/')
  return render(<App />)
}

describe('EventsPage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('shows a loading skeleton before the programme arrives', async () => {
    server.use(
      http.get('*/api/events', async () => {
        await delay(200)
        return HttpResponse.json({ events: [] })
      }),
    )

    renderDashboard()

    expect(await screen.findByRole('status', { name: 'Loading events' })).toBeInTheDocument()
    expect(await screen.findByText(/No events yet/)).toBeInTheDocument()
  })

  it('renders the event stubs', async () => {
    server.use(http.get('*/api/events', () => HttpResponse.json({ events })))

    renderDashboard()

    expect(await screen.findByRole('heading', { name: 'Summer Night' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Designing for Everyone' })).toBeInTheDocument()
    expect(screen.getByText('2 nights')).toBeInTheDocument()
  })

  it('explains an empty result and resets the filters', async () => {
    const browser = userEvent.setup()
    server.use(
      http.get('*/api/events', () => HttpResponse.json({ events })),
      http.get('*/api/events/search', () => HttpResponse.json({ events: [] })),
    )

    renderDashboard()

    expect(await screen.findByRole('heading', { name: 'Summer Night' })).toBeInTheDocument()

    await browser.type(screen.getByLabelText('Name'), 'jazz')
    expect(await screen.findByText(/No events match these filters/)).toBeInTheDocument()

    const resetButtons = screen.getAllByRole('button', { name: 'Reset filters' })
    await browser.click(resetButtons[resetButtons.length - 1])
    expect(await screen.findByRole('heading', { name: 'Summer Night' })).toBeInTheDocument()
  })

  it('shows an error state and retries on demand', async () => {
    const browser = userEvent.setup()
    let failing = true

    server.use(
      http.get('*/api/events', () =>
        failing
          ? HttpResponse.json(
              { error: { code: 'INTERNAL_ERROR', message: 'Could not load events.' } },
              { status: 500 },
            )
          : HttpResponse.json({ events }),
      ),
    )

    renderDashboard()

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load events.')
    failing = false
    await browser.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('heading', { name: 'Summer Night' })).toBeInTheDocument()
  })

  it('opens the booking dialog from the keyboard and returns focus on Escape', async () => {
    const browser = userEvent.setup()
    server.use(http.get('*/api/events', () => HttpResponse.json({ events: [events[0]] })))

    renderDashboard()

    const book = await screen.findByRole('button', { name: 'Book seats for Summer Night' })
    book.focus()
    await browser.keyboard('{Enter}')

    expect(
      await screen.findByRole('heading', { name: /Book seats — Summer Night/ }),
    ).toBeInTheDocument()

    await browser.keyboard('{Escape}')

    await waitFor(() =>
      expect(
        screen.queryByRole('heading', { name: /Book seats — Summer Night/ }),
      ).not.toBeInTheDocument(),
    )
    await waitFor(() => expect(book).toHaveFocus())
  })

  it('sends every filter to the search endpoint', async () => {
    const browser = userEvent.setup()
    const searchUrls: URL[] = []

    server.use(
      http.get('*/api/events', () => HttpResponse.json({ events })),
      http.get('*/api/events/search', ({ request }) => {
        searchUrls.push(new URL(request.url))
        return HttpResponse.json({ events: [] })
      }),
    )

    renderDashboard()

    await browser.type(await screen.findByLabelText('Name'), 'Jazz')
    await browser.type(screen.getByLabelText('Venue'), 'Grand Hall')
    await browser.type(screen.getByLabelText('Category'), 'concert')

    const dateFrom = screen.getByLabelText('From')
    const dateTo = screen.getByLabelText('To')
    await browser.clear(dateFrom)
    await browser.type(dateFrom, '2027-06-01')
    await browser.clear(dateTo)
    await browser.type(dateTo, '2027-06-30')

    await browser.type(screen.getByLabelText('Min price'), '10')
    await browser.type(screen.getByLabelText('Max price'), '50')

    await waitFor(
      () => {
        const last = searchUrls.at(-1)
        expect(last?.searchParams.get('name')).toBe('Jazz')
        expect(last?.searchParams.get('venue')).toBe('Grand Hall')
        expect(last?.searchParams.get('category')).toBe('concert')
        expect(last?.searchParams.get('dateFrom')).toBe('2027-06-01T00:00:00.000Z')
        expect(last?.searchParams.get('dateTo')).toBe('2027-06-30T23:59:59.999Z')
        expect(last?.searchParams.get('minPrice')).toBe('10')
        expect(last?.searchParams.get('maxPrice')).toBe('50')
      },
      { timeout: 3000 },
    )
  })

  it('summarises active filters as removable chips', async () => {
    const browser = userEvent.setup()
    server.use(
      http.get('*/api/events', () => HttpResponse.json({ events })),
      http.get('*/api/events/search', () => HttpResponse.json({ events })),
    )

    renderDashboard()

    expect(await screen.findByRole('heading', { name: 'Summer Night' })).toBeInTheDocument()

    await browser.type(screen.getByLabelText('Name'), 'jazz')

    const chip = await screen.findByRole('button', { name: 'Clear Name filter' })
    expect(chip).toHaveTextContent('Name: jazz')

    await browser.click(chip)

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Clear Name filter' })).not.toBeInTheDocument(),
    )
    expect(screen.getByLabelText('Name')).toHaveValue('')
  })

  it('flags contradictory date and price ranges in the fields', async () => {
    server.use(
      http.get('*/api/events', () => HttpResponse.json({ events })),
      http.get('*/api/events/search', () => HttpResponse.json({ events: [] })),
    )

    renderDashboard()

    expect(await screen.findByRole('heading', { name: 'Summer Night' })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2027-07-01' } })
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2027-06-01' } })
    expect(await screen.findByText('From date is after To date')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Min price'), { target: { value: '50' } })
    fireEvent.change(screen.getByLabelText('Max price'), { target: { value: '10' } })
    expect(await screen.findByText('Min price is above Max price')).toBeInTheDocument()
  })

  it('shows Updating while a refetch is in flight', async () => {
    const browser = userEvent.setup()
    server.use(
      http.get('*/api/events', () => HttpResponse.json({ events })),
      http.get('*/api/events/search', async () => {
        await delay(800)
        return HttpResponse.json({ events: [events[0]] })
      }),
    )

    renderDashboard()

    expect(await screen.findByRole('heading', { name: 'Summer Night' })).toBeInTheDocument()

    await browser.type(screen.getByLabelText('Name'), 'sum')

    expect(await screen.findByText('Updating…')).toBeInTheDocument()
  })
})
