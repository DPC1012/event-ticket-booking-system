import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { EventCard } from './EventCard'
import type { Event } from '../../api/types'

const baseEvent: Event = {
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

describe('EventCard', () => {
  it('shows the event facts on a ticket stub', () => {
    render(<EventCard event={baseEvent} />)

    expect(screen.getByRole('heading', { name: 'Summer Night' })).toBeInTheDocument()
    expect(screen.getByText(/Grand Hall/)).toBeInTheDocument()
    expect(screen.getByText('concert')).toBeInTheDocument()
    expect(screen.getByText('$25.50')).toBeInTheDocument()
    expect(screen.getByText(/Jun 1, 2027/)).toBeInTheDocument()
    expect(screen.getByText('12 seats left')).toBeInTheDocument()
    expect(screen.getByText('SUM-001')).toBeInTheDocument()
    expect(screen.getByText('Event code SUM-001')).toBeInTheDocument()
  })

  it('uses the singular for the last seat', () => {
    render(<EventCard event={{ ...baseEvent, seatsAvailable: 1 }} />)

    expect(screen.getByText('1 seat left')).toBeInTheDocument()
  })

  it('disables booking when the event is sold out', () => {
    render(<EventCard event={{ ...baseEvent, seatsAvailable: 0 }} />)

    const button = screen.getByRole('button', { name: 'Sold out' })
    expect(button).toBeDisabled()
    expect(screen.getByText('Sold out', { selector: 'p' })).toBeInTheDocument()
  })

  it('disables booking once the event has started', () => {
    render(
      <EventCard
        event={{ ...baseEvent, dateTime: '2020-01-01T18:00:00.000Z', seatsAvailable: 4 }}
      />,
    )

    expect(screen.getByRole('button', { name: 'Started' })).toBeDisabled()
    expect(screen.getByText('Started', { selector: 'p' })).toBeInTheDocument()
    expect(screen.queryByText(/seats left/)).not.toBeInTheDocument()
  })

  it('notifies the page when the book button is used', async () => {
    const browser = userEvent.setup()
    const onBook = vi.fn()
    render(<EventCard event={baseEvent} onBook={onBook} />)

    await browser.click(screen.getByRole('button', { name: 'Book seats for Summer Night' }))

    expect(onBook).toHaveBeenCalledWith(baseEvent)
  })
})
