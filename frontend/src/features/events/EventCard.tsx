import type { CSSProperties } from 'react'
import type { Event } from '../../api/types'
import { Button } from '../../components/Button'
import { formatDateTime, formatMoney, isStarted } from '../../lib/format'

export interface EventCardProps {
  event: Event
  onBook?: (event: Event) => void
  style?: CSSProperties
}

export function EventCard({ event, onBook, style }: EventCardProps) {
  const soldOut = event.seatsAvailable === 0
  const started = isStarted(event.dateTime)
  const disabled = soldOut || started
  const actionLabel = soldOut ? 'Sold out' : started ? 'Started' : 'Book seats'
  const accessibleLabel = soldOut || started ? actionLabel : `Book seats for ${event.name}`
  const seatsLabel = soldOut
    ? 'Sold out'
    : started
      ? 'Started'
      : event.seatsAvailable === 1
        ? '1 seat left'
        : `${event.seatsAvailable} seats left`
  const seatsClassName = soldOut
    ? 'font-medium text-error'
    : started
      ? 'font-medium text-ink'
      : 'text-ink/70'
  const titleId = `event-${event.id}-title`

  return (
    <article
      aria-labelledby={titleId}
      style={style}
      className="stub-enter flex overflow-hidden rounded-sm border border-line bg-white/70"
    >
      <div aria-hidden="true" className="relative w-11 shrink-0 overflow-hidden bg-midnight text-paper">
        <span className="absolute inset-y-3 left-1/2 flex -translate-x-1/2 rotate-180 items-center justify-center overflow-hidden font-display text-[11px] font-semibold whitespace-nowrap tracking-[0.18em] [text-overflow:ellipsis] [writing-mode:vertical-rl]">
          {event.code}
        </span>
      </div>

      <div className="stub-perforation relative flex min-w-0 flex-1 flex-col gap-5 p-4 sm:p-5">
        <span
          aria-hidden="true"
          className={`stub-notch absolute -left-[9px] -top-2 h-4 w-4 rounded-full ${
            soldOut ? '' : 'border border-line'
          }`}
        />
        <span
          aria-hidden="true"
          className={`stub-notch absolute -bottom-2 -left-[9px] h-4 w-4 rounded-full ${
            soldOut ? '' : 'border border-line'
          }`}
        />

        <div className="min-w-0">
          <span className="sr-only">Event code {event.code}</span>
          <h2 id={titleId} className="text-xl break-words">
            {event.name}
          </h2>
          <p className="mt-1 text-sm text-ink/75 break-words">
            {event.venue} · {formatDateTime(event.dateTime)}
          </p>
          <p className="mt-1 text-sm capitalize text-ink/70">{event.category}</p>
        </div>

        <div className="mt-auto flex items-end justify-between gap-4 pt-1">
          <div>
            <p className="font-display text-lg font-semibold tabular-nums">
              {formatMoney(event.ticketPrice)}
            </p>
            <p className={`text-sm tabular-nums ${seatsClassName}`}>{seatsLabel}</p>
          </div>
          <Button
            type="button"
            variant={disabled ? 'secondary' : 'primary'}
            disabled={disabled}
            onClick={() => onBook?.(event)}
            aria-label={accessibleLabel}
          >
            {actionLabel}
          </Button>
        </div>
      </div>
    </article>
  )
}

