import { useEffect, useState } from 'react'
import type { Event } from '../../api/types'
import type { EventFilters } from '../../api/events'
import { ApiError } from '../../api/client'
import { Button } from '../../components/Button'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { Skeleton } from '../../components/Skeleton'
import { BookDialog } from './BookDialog'
import { EventCard } from './EventCard'
import { SearchFilters } from './SearchFilters'
import { useEvents } from './useEvents'

const DEBOUNCE_MS = 300

const FILTER_LABELS: Record<keyof EventFilters, string> = {
  name: 'Name',
  venue: 'Venue',
  category: 'Category',
  dateFrom: 'From',
  dateTo: 'To',
  minPrice: 'Min price',
  maxPrice: 'Max price',
}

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
  const { data, isPending, isFetching, isError, error, refetch } = useEvents(debouncedFilters)

  const events = data ?? []
  const hasActiveFilters = Object.values(debouncedFilters).some(
    (value) => value !== undefined && value !== '',
  )
  const activeChips = (Object.keys(filters) as (keyof EventFilters)[])
    .filter((key) => filters[key])
    .map((key) => ({ key, label: FILTER_LABELS[key], value: filters[key] as string }))

  function clearFilter(key: keyof EventFilters) {
    setFilters((current) => {
      const next = { ...current }
      delete next[key]
      return next
    })
  }
  const showCount = !isPending && !isError
  const countLabel =
    events.length === 1 ? '1 night' : events.length === 0 ? 'No nights' : `${events.length} nights`

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[40px]">What's on</h1>
        </div>
        {showCount && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p aria-live="polite" className="text-sm font-medium text-ink/70">
              {countLabel}
            </p>
            <span className="text-sm text-ink/70">Soonest first</span>
            {isFetching && <span className="text-sm text-ink/70">Updating…</span>}
          </div>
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

        <section aria-label="Events" aria-busy={isFetching || undefined}>
          {activeChips.length > 0 && (
            <ul aria-label="Active filters" className="mb-4 flex flex-wrap gap-2">
              {activeChips.map((chip) => (
                <li key={chip.key}>
                  <button
                    type="button"
                    aria-label={`Clear ${chip.label} filter`}
                    onClick={() => clearFilter(chip.key)}
                    className="inline-flex min-h-11 items-center gap-1 rounded-sm border border-midnight/25 px-2 py-1 text-sm font-semibold text-midnight hover:bg-midnight/10"
                  >
                    {chip.label}: {chip.value} <span aria-hidden="true">×</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {isPending ? (
            <Skeleton label="Loading events" layout="grid" />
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
            hasActiveFilters ? (
              <EmptyState
                title="No events match these filters."
                description="Try fewer filters or a different search."
                action={
                  <Button type="button" variant="secondary" onClick={() => setFilters({})}>
                    Reset filters
                  </Button>
                }
              />
            ) : (
              <EmptyState
                title="No events yet."
                description="The programme is empty for now."
              />
            )
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {events.map((event, index) => (
                <EventCard
                  key={event.id}
                  event={event}
                  onBook={setSelectedEvent}
                  style={{ animationDelay: `${Math.min(index, 10) * 40}ms` }}
                />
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
