import { useEffect, useState } from 'react'
import type { Event } from '../../api/types'
import type { EventFilters } from '../../api/events'
import { ApiError } from '../../api/client'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { Skeleton } from '../../components/Skeleton'
import { BookDialog } from './BookDialog'
import { EventCard } from './EventCard'
import { SearchFilters } from './SearchFilters'
import { useEvents } from './useEvents'

const DEBOUNCE_MS = 300

function useDebouncedFilters(filters: EventFilters): EventFilters {
  const [debounced, setDebounced] = useState(filters)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(filters), DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [filters])

  return debounced
}

export function EventsPage() {
  const [filters, setFilters] = useState<EventFilters>({})
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)
  const debouncedFilters = useDebouncedFilters(filters)
  const { data, isPending, isError, error, refetch } = useEvents(debouncedFilters)

  const events = data ?? []
  const showCount = !isPending && !isError
  const countLabel =
    events.length === 1 ? '1 night' : events.length === 0 ? 'No nights' : `${events.length} nights`

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-4xl">What's on</h1>
          <p className="mt-2 text-ink/70">
            Concerts, conferences, sport and theatre. Pick a night and book your seats.
          </p>
        </div>
        {showCount && (
          <p aria-live="polite" className="text-sm font-medium text-ink/60">
            {countLabel}
          </p>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside aria-label="Search and filters" className="lg:sticky lg:top-6 lg:self-start">
          <SearchFilters
            value={filters}
            onChange={setFilters}
            onReset={() => setFilters({})}
          />
        </aside>

        <section aria-label="Events">
          {isPending ? (
            <Skeleton label="Loading events" />
          ) : isError ? (
            <ErrorState
              message={
                error instanceof ApiError
                  ? error.message
                  : 'Could not load events. Check your connection and try again.'
              }
              onRetry={() => void refetch()}
            />
          ) : events.length === 0 ? (
            <EmptyState
              title="No events match these filters."
              description="Try fewer filters or a different search."
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {events.map((event) => (
                <EventCard key={event.id} event={event} onBook={setSelectedEvent} />
              ))}
            </div>
          )}
        </section>
      </div>

      {selectedEvent && (
        <BookDialog event={selectedEvent} onClose={() => setSelectedEvent(null)} />
      )}
    </div>
  )
}
