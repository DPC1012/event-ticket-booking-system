import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { ApiError } from '../../api/client'
import type { Event } from '../../api/types'
import { Button } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { Field } from '../../components/Field'
import { formatDateTime, formatMoney, isStarted } from '../../lib/format'
import { useBookTickets } from './useBookTickets'

interface BookDialogProps {
  event: Event
  onClose: () => void
}

const bookingSchema = z.object({
  tickets: z
    .number({ error: 'Choose a whole number of seats' })
    .int('Choose a whole number of seats')
    .min(1, 'Book at least one seat'),
})

type BookingValues = z.infer<typeof bookingSchema>

export function BookDialog({ event, onClose }: BookDialogProps) {
  const mutation = useBookTickets(event.id)
  const unavailable = event.seatsAvailable === 0 || isStarted(event.dateTime)

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<BookingValues>({
    resolver: zodResolver(bookingSchema),
    defaultValues: { tickets: 1 },
  })

  const tickets = watch('tickets')
  const safeTickets = Number.isFinite(tickets) ? Math.max(0, Math.floor(tickets)) : 0
  const overLimit = safeTickets > event.seatsAvailable
  const quantityError = !Number.isFinite(tickets) || tickets < 1
    ? 'Book at least one seat'
    : !Number.isInteger(tickets)
      ? 'Choose a whole number of seats'
      : overLimit
        ? `Only ${event.seatsAvailable} ${event.seatsAvailable === 1 ? 'seat' : 'seats'} left.`
        : undefined
  const validQuantity =
    Number.isFinite(tickets) && Number.isInteger(tickets) && tickets >= 1 && !overLimit
  const total = event.ticketPrice * safeTickets
  const pending = isSubmitting || mutation.isPending
  const serverError =
    mutation.error instanceof ApiError
      ? mutation.error.message
      : mutation.error
        ? 'Could not book these seats. Try again.'
        : null

  async function onSubmit(values: BookingValues) {
    if (values.tickets > event.seatsAvailable) return

    try {
      await mutation.mutateAsync(values.tickets)
      onClose()
    } catch {
      // The failure is surfaced through mutation.error below.
    }
  }

  return (
    <Dialog onClose={onClose} labelledBy="book-dialog-title">
      <h2 id="book-dialog-title" className="text-2xl">
        Book seats — {event.name}
      </h2>
      <p className="mt-1 text-sm text-ink/70">
        {formatDateTime(event.dateTime)} · {event.venue}
      </p>

      <form className="mt-5 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        {serverError && (
          <div
            role="alert"
            className="rounded-sm border border-flamingo bg-flamingo/10 px-3 py-2 text-sm font-medium text-ink"
          >
            {serverError}
          </div>
        )}

        <Field
          label="Number of seats"
          type="number"
          min={1}
          max={event.seatsAvailable}
          step={1}
          inputMode="numeric"
          error={errors.tickets?.message ?? quantityError}
          hint={`Up to ${event.seatsAvailable} ${event.seatsAvailable === 1 ? 'seat' : 'seats'} per booking.`}
          {...register('tickets', { valueAsNumber: true })}
        />

        <p aria-live="polite" className="text-right font-display text-lg font-semibold tabular-nums">
          Total {validQuantity ? formatMoney(total) : '—'}
        </p>

        <p className="text-sm text-ink/70">
          Seats are a quantity, not assigned seats. You can cancel before the event starts.
        </p>

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose}>
            Keep browsing
          </Button>
          <Button
            type="submit"
            aria-label={`Book ${safeTickets} ${safeTickets === 1 ? 'seat' : 'seats'}`}
            disabled={pending || unavailable || !validQuantity}
          >
            {pending
              ? 'Booking…'
              : `Book ${safeTickets} ${safeTickets === 1 ? 'seat' : 'seats'}`}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
