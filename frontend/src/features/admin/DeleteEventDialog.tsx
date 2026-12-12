import { ApiError } from '../../api/client'
import type { Event } from '../../api/types'
import { Button } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { useDeleteEvent } from './useAdminEvents'

interface DeleteEventDialogProps {
  event: Event
  onClose: () => void
}

export function DeleteEventDialog({ event, onClose }: DeleteEventDialogProps) {
  const mutation = useDeleteEvent()
  const serverError =
    mutation.error instanceof ApiError
      ? mutation.error.message
      : mutation.error
        ? 'Could not delete the event. Try again.'
        : null

  async function confirm() {
    try {
      await mutation.mutateAsync(event.id)
      onClose()
    } catch {
      // The conflict stays visible inside the dialog.
    }
  }

  return (
    <Dialog onClose={onClose} labelledBy="delete-event-title">
      <h2 id="delete-event-title" className="text-2xl">
        Delete event?
      </h2>
      <p className="mt-2 text-ink/70">
        {event.name} will be removed from the programme. Events with bookings cannot be deleted.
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
          Keep event
        </Button>
        <Button
          type="button"
          variant="danger"
          onClick={() => void confirm()}
          disabled={mutation.isPending}
        >
          {mutation.isPending ? 'Deleting…' : 'Delete event'}
        </Button>
      </div>
    </Dialog>
  )
}
