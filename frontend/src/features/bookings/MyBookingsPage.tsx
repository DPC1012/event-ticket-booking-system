import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../../api/client'
import type { Booking } from '../../api/types'
import { Badge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { Skeleton } from '../../components/Skeleton'
import { formatDate, formatDateTime, formatMoney, isStarted } from '../../lib/format'
import { CancelBookingDialog } from './CancelBookingDialog'
import { useBookings } from './useBookings'

function canCancel(booking: Booking): boolean {
  return (
    booking.status === 'CONFIRMED' &&
    Boolean(booking.event) &&
    !isStarted(booking.event!.dateTime)
  )
}

function BookingCard({ booking, onCancel }: { booking: Booking; onCancel: (booking: Booking) => void }) {
  const cancelled = booking.status === 'CANCELLED'
  const event = booking.event
  const titleId = `booking-${booking.id}-title`

  return (
    <article
      aria-labelledby={titleId}
      className="relative flex overflow-hidden rounded-sm border border-line bg-white/70"
    >
      <div
        aria-hidden="true"
        className={`flex w-11 shrink-0 items-center justify-center py-4 ${
          cancelled ? 'bg-ink/25 text-paper' : 'bg-midnight text-paper'
        }`}
      >
        <span className="rotate-180 font-display text-[11px] font-semibold tracking-[0.18em] [writing-mode:vertical-rl]">
          {event?.code ?? 'TICKET'}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {cancelled ? (
              <span className="stamp absolute right-4 top-4 text-xs text-ink/75 sm:right-5 sm:top-5">
                Cancelled
              </span>
            ) : (
              <Badge tone="success">Confirmed</Badge>
            )}
            <span className="text-xs text-ink/70">Booked {formatDate(booking.bookedAt)}</span>
          </div>
          <h2 id={titleId} className="mt-2 text-xl">
            {event?.name ?? 'Event'}
          </h2>
          <p className="mt-1 text-sm text-ink/70">
            {event ? `${event.venue} · ${formatDateTime(event.dateTime)}` : 'Event details unavailable'}
          </p>
          <p className="mt-1 text-sm text-ink/70">
            {booking.tickets === 1 ? '1 ticket' : `${booking.tickets} tickets`} ·{' '}
            <span className="font-semibold tabular-nums text-ink">
              {formatMoney(booking.totalPrice)}
            </span>
          </p>
          {cancelled && (
            <p className="mt-2 text-sm text-ink/70">Seats returned to the pool.</p>
          )}
        </div>

        {canCancel(booking) && (
          <Button type="button" variant="secondary" onClick={() => onCancel(booking)}>
            Cancel booking
          </Button>
        )}
      </div>
    </article>
  )
}

export function MyBookingsPage() {
  const { data, isPending, isError, error, refetch } = useBookings()
  const [cancelling, setCancelling] = useState<Booking | null>(null)
  const bookings = data ?? []

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-4xl">Your tickets</h1>
          <p className="mt-2 text-ink/70">Everything you have booked, including cancelled history.</p>
        </div>
        {!isPending && !isError && bookings.length > 0 && (
          <p aria-live="polite" className="text-sm font-medium text-ink/70">
            {bookings.length === 1 ? '1 booking' : `${bookings.length} bookings`}
          </p>
        )}
      </div>

      {isPending ? (
        <Skeleton label="Loading bookings" />
      ) : isError ? (
        <ErrorState
          message={
            error instanceof ApiError
              ? error.message
              : 'Could not load bookings. Check your connection and try again.'
          }
          onRetry={() => void refetch()}
        />
      ) : bookings.length === 0 ? (
        <EmptyState
          title="You haven't booked anything yet."
          description="Find a night out and your tickets will collect here."
          action={
            <Link
              to="/"
              className="inline-flex min-h-11 items-center rounded-sm bg-midnight px-4 py-2 font-semibold text-paper hover:bg-midnight/90"
            >
              Browse events
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => (
            <BookingCard key={booking.id} booking={booking} onCancel={setCancelling} />
          ))}
        </div>
      )}

      {cancelling && (
        <CancelBookingDialog booking={cancelling} onClose={() => setCancelling(null)} />
      )}
    </div>
  )
}

