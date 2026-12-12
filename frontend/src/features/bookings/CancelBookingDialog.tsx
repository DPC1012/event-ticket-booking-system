import { ApiError } from '../../api/client'
import type { Booking } from '../../api/types'
import { Button } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { useCancelBooking } from './useCancelBooking'

interface CancelBookingDialogProps {
  booking: Booking
  onClose: () => void
}

export function CancelBookingDialog({ booking, onClose }: CancelBookingDialogProps) {
  const mutation = useCancelBooking()
  const seats = booking.tickets === 1 ? '1 seat' : `${booking.tickets} seats`
  const serverError =
    mutation.error instanceof ApiError
      ? mutation.error.message
      : mutation.error
        ? 'Could not cancel the booking. Try again.'
        : null

  async function confirm() {
    try {
      await mutation.mutateAsync(booking.id)
      onClose()
    } catch {
      // The failure stays visible inside the dialog.
    }
  }

  return (
    <Dialog onClose={onClose} labelledBy="cancel-booking-title">
      <h2 id="cancel-booking-title" className="text-2xl">
        Cancel this booking?
      </h2>
      <p className="mt-2 text-ink/70">
        {seats} for {booking.event?.name ?? 'this event'} will go back to the pool. This cannot be
        undone.
      </p>

      {serverError && (
        <div
          role="alert"
          className="mt-4 rounded-sm border border-flamingo bg-flamingo/10 px-3 py-2 text-sm font-medium text-ink"
        >
          {serverError}
        </div>
      )}

      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose} disabled={mutation.isPending}>
          Keep booking
        </Button>
        <Button
          type="button"
          variant="danger"
          onClick={() => void confirm()}
          disabled={mutation.isPending}
        >
          {mutation.isPending ? 'Cancelling…' : 'Yes, cancel booking'}
        </Button>
      </div>
    </Dialog>
  )
}
