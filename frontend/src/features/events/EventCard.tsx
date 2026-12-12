import type { Event } from '../../api/types'
import { Button } from '../../components/Button'
import { formatDateTime, formatMoney, isStarted } from '../../lib/format'

export interface EventCardProps {
  event: Event
  onBook?: (event: Event) => void
}

export function EventCard({ event, onBook }: EventCardProps) {
  const soldOut = event.seatsAvailable === 0
  const started = isStarted(event.dateTime)
  const disabled = soldOut || started
  const actionLabel = soldOut ? 'Sold out' : started ? 'Started' : 'Book seats'
  const accessibleLabel = soldOut || started ? actionLabel : `Book seats for ${event.name}`
  const titleId = `event-${event.id}-title`

  return (
    <article
      aria-labelledby={titleId}
      className="stub-enter flex overflow-hidden rounded-sm border border-line bg-white/70"
    >
      <div
        aria-hidden="true"
        className="flex w-11 shrink-0 items-center justify-center bg-midnight py-4 text-paper"
      >
        <span className="rotate-180 font-display text-[11px] font-semibold tracking-[0.18em] [writing-mode:vertical-rl]">
          {event.code}
        </span>
      </div>

      <div className="stub-perforation relative flex flex-1 flex-col gap-5 p-4 sm:p-5">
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

        <div>
          <h2 id={titleId} className="text-xl">
            {event.name}
          </h2>
          <p className="mt-1 text-sm text-ink/75">
            {event.venue} · {formatDateTime(event.dateTime)}
          </p>
          <p className="mt-1 text-sm text-ink/70">{event.category}</p>
        </div>

        <div className="mt-auto flex items-end justify-between gap-4 pt-1">
          <div>
            <p className="font-display text-lg font-semibold tabular-nums">
              {formatMoney(event.ticketPrice)}
            </p>
            <p
              className={`text-sm tabular-nums ${soldOut ? 'font-medium text-[#A3203A]' : 'text-ink/70'}`}
            >
              {soldOut
                ? 'Sold out'
                : event.seatsAvailable === 1
                  ? '1 seat left'
                  : `${event.seatsAvailable} seats left`}
            </p>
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

