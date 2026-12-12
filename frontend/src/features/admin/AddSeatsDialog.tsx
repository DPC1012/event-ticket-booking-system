import { useState, type FormEvent } from 'react'
import { ApiError } from '../../api/client'
import type { Event } from '../../api/types'
import { Button } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { Field } from '../../components/Field'
import { useAddSeatsData } from './useAdminEvents'

interface AddSeatsDialogProps {
  event: Event
  onClose: () => void
}

export function AddSeatsDialog({ event, onClose }: AddSeatsDialogProps) {
  const mutation = useAddSeatsData(event.id)
  const [seats, setSeats] = useState('1')
  const [validationError, setValidationError] = useState<string | null>(null)

  const serverError =
    mutation.error instanceof ApiError
      ? mutation.error.message
      : mutation.error
        ? 'Could not add seats. Try again.'
        : null

  async function onSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault()

    const value = seats.trim()

    if (!/^\d+$/.test(value) || Number(value) < 1) {
      setValidationError('Add at least one seat')
      return
    }

    setValidationError(null)

    try {
      await mutation.mutateAsync(Number(value))
      onClose()
    } catch {
      // The server message is shown inside the dialog.
    }
  }

  return (
    <Dialog onClose={onClose} labelledBy="add-seats-title">
      <h2 id="add-seats-title" className="text-2xl">
        Add seats
      </h2>
      <p className="mt-2 text-ink/70">
        {event.name} has {event.seatsAvailable}{' '}
        {event.seatsAvailable === 1 ? 'seat' : 'seats'} available.
      </p>

      <form className="mt-5 space-y-4" onSubmit={onSubmit} noValidate>
        {serverError && (
          <div
            role="alert"
            className="rounded-sm border border-flamingo bg-flamingo/10 px-3 py-2 text-sm font-medium text-ink"
          >
            {serverError}
          </div>
        )}

        <Field
          label="Seats to add"
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          value={seats}
          error={validationError ?? undefined}
          onChange={(changeEvent) => {
            setSeats(changeEvent.target.value)
            setValidationError(null)
          }}
        />

        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Adding…' : 'Add seats'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
