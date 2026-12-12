import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../../api/client'
import type { Event } from '../../api/types'
import { Badge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { Skeleton } from '../../components/Skeleton'
import { formatDateTime, formatMoney, isStarted } from '../../lib/format'
import { AddSeatsDialog } from './AddSeatsDialog'
import { DeleteEventDialog } from './DeleteEventDialog'
import { useAdminEvents } from './useAdminEvents'

function AdminEventRow({
  event,
  onAddSeats,
  onDelete,
}: {
  event: Event
  onAddSeats: (event: Event) => void
  onDelete: (event: Event) => void
}) {
  const titleId = `admin-event-${event.id}-title`
  const started = isStarted(event.dateTime)

  return (
    <article
      aria-labelledby={titleId}
      className="flex flex-col gap-4 rounded-sm border border-line bg-white/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-sm bg-midnight px-2 py-0.5 text-xs font-semibold text-paper">
            {event.code}
          </span>
          <Badge tone="butter">{event.category}</Badge>
          {started && <Badge tone="muted">Past</Badge>}
          {event.seatsAvailable === 0 && <Badge tone="danger">Sold out</Badge>}
        </div>
        <h2 id={titleId} className="mt-2 text-xl">
          {event.name}
        </h2>
        <p className="mt-1 text-sm text-ink/70">
          {event.venue} · {formatDateTime(event.dateTime)}
        </p>
        <div className="mt-1 flex flex-wrap gap-x-4 text-sm tabular-nums text-ink/70">
          <span>{formatMoney(event.ticketPrice)}</span>
          <span>{event.seatsAvailable} seats</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Link
          to={`/admin/events/${event.id}/edit`}
          className="inline-flex min-h-11 items-center rounded-sm border border-midnight/25 px-3 py-2 text-sm font-semibold text-midnight hover:bg-midnight/10"
        >
          Edit
        </Link>
        <Button
          type="button"
          variant="secondary"
          aria-label={`Add seats to ${event.name}`}
          onClick={() => onAddSeats(event)}
        >
          Add seats
        </Button>
        <Button
          type="button"
          variant="danger"
          aria-label={`Delete ${event.name}`}
          onClick={() => onDelete(event)}
        >
          Delete
        </Button>
      </div>
    </article>
  )
}

export function AdminEventsPage() {
  const { data, isPending, isError, error, refetch } = useAdminEvents()
  const [addingSeats, setAddingSeats] = useState<Event | null>(null)
  const [deleting, setDeleting] = useState<Event | null>(null)
  const events = data ?? []

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-4xl">Manage events</h1>
          <p className="mt-2 text-ink/70">
            The whole programme, past and upcoming. Changes appear for everyone immediately.
          </p>
        </div>
        <Link
          to="/admin/events/new"
          className="inline-flex min-h-11 items-center rounded-sm bg-midnight px-4 py-2 font-semibold text-paper hover:bg-midnight/90"
        >
          Create event
        </Link>
      </div>

      {isPending ? (
        <Skeleton label="Loading admin events" />
      ) : isError ? (
        <ErrorState
          message={
            error instanceof ApiError
              ? error.message
              : 'Could not load the programme. Try again.'
          }
          onRetry={() => void refetch()}
        />
      ) : events.length === 0 ? (
        <EmptyState
          title="No events yet."
          description="Add the first night to the programme."
          action={
            <Link
              to="/admin/events/new"
              className="inline-flex min-h-11 items-center rounded-sm bg-midnight px-4 py-2 font-semibold text-paper hover:bg-midnight/90"
            >
              Create event
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {events.map((event) => (
            <AdminEventRow
              key={event.id}
              event={event}
              onAddSeats={setAddingSeats}
              onDelete={setDeleting}
            />
          ))}
        </div>
      )}

      {addingSeats && (
        <AddSeatsDialog event={addingSeats} onClose={() => setAddingSeats(null)} />
      )}
      {deleting && <DeleteEventDialog event={deleting} onClose={() => setDeleting(null)} />}
    </div>
  )
}

