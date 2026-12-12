import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { ApiError } from '../../api/client'
import type { Event } from '../../api/types'
import { Button } from '../../components/Button'
import { Field } from '../../components/Field'
import { useCreateEvent, useUpdateEvent } from './useAdminEvents'

const categorySuggestions = ['concert', 'conference', 'sports', 'theatre']

const eventSchema = z.object({
  code: z.string().trim().min(1, 'Event code is required').max(50),
  name: z.string().trim().min(1, 'Event name is required').max(200),
  venue: z.string().trim().min(1, 'Venue is required').max(200),
  category: z.string().trim().min(1, 'Category is required').max(100),
  dateTime: z.string().min(1, 'Date and time are required'),
  ticketPrice: z
    .string()
    .min(1, 'Ticket price is required')
    .refine((value) => !Number.isNaN(Number(value)), 'Ticket price must be a number')
    .refine((value) => Number(value) >= 0, 'Ticket price cannot be negative'),
  seatsAvailable: z
    .string()
    .min(1, 'Seats are required')
    .refine((value) => /^\d+$/.test(value.trim()), 'Seats must be a whole number'),
})

type EventValues = z.infer<typeof eventSchema>

function toLocalInput(iso: string): string {
  return iso.slice(0, 16)
}

function toIsoUtc(value: string): string {
  return value.length === 16 ? `${value}:00.000Z` : `${value}Z`
}

interface EventFormProps {
  mode: 'create' | 'edit'
  initial?: Event
}

export function EventForm({ mode, initial }: EventFormProps) {
  const navigate = useNavigate()
  const createMutation = useCreateEvent()
  const updateMutation = useUpdateEvent(initial?.id)
  const mutation = mode === 'create' ? createMutation : updateMutation

  const defaults: EventValues = initial
    ? {
        code: initial.code,
        name: initial.name,
        venue: initial.venue,
        category: initial.category,
        dateTime: toLocalInput(initial.dateTime),
        ticketPrice: String(initial.ticketPrice),
        seatsAvailable: String(initial.seatsAvailable),
      }
    : {
        code: '',
        name: '',
        venue: '',
        category: '',
        dateTime: '',
        ticketPrice: '',
        seatsAvailable: '',
      }

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EventValues>({ resolver: zodResolver(eventSchema), defaultValues: defaults })

  const serverError =
    mutation.error instanceof ApiError
      ? mutation.error.message
      : mutation.error
        ? 'Could not save the event. Try again.'
        : null

  async function onSubmit(values: EventValues) {
    const payload = {
      code: values.code,
      name: values.name,
      venue: values.venue,
      category: values.category,
      dateTime: toIsoUtc(values.dateTime),
      ticketPrice: Number(values.ticketPrice),
      seatsAvailable: Number(values.seatsAvailable),
    }

    try {
      if (mode === 'create') {
        await createMutation.mutateAsync(payload)
      } else {
        await updateMutation.mutateAsync(payload)
      }
      navigate('/admin/events')
    } catch {
      // The server message is rendered above the form.
    }
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-4xl">{mode === 'create' ? 'Create event' : 'Edit event'}</h1>
      <p className="mt-2 text-ink/70">
        {mode === 'create'
          ? 'Add a night to the programme. Admin changes go live immediately.'
          : `Editing ${initial?.code ?? 'event'}.`}
      </p>

      <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        {serverError && (
          <div
            role="alert"
            className="rounded-sm border border-flamingo bg-flamingo/10 px-3 py-2 text-sm font-medium text-ink"
          >
            {serverError}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Event code"
            hint="Unique; stored uppercase."
            error={errors.code?.message}
            {...register('code')}
          />
          <Field
            label="Category"
            list="admin-category-suggestions"
            hint="concert, conference, sports, theatre."
            error={errors.category?.message}
            {...register('category')}
          />
          <datalist id="admin-category-suggestions">
            {categorySuggestions.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
        </div>

        <Field
          label="Event name"
          error={errors.name?.message}
          {...register('name')}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Venue" error={errors.venue?.message} {...register('venue')} />
          <Field
            label="Date and time"
            type="datetime-local"
            step={60}
            error={errors.dateTime?.message}
            {...register('dateTime')}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Ticket price"
            type="number"
            min={0}
            step="0.01"
            inputMode="decimal"
            hint="Major units, e.g. 25.50"
            error={errors.ticketPrice?.message}
            {...register('ticketPrice')}
          />
          <Field
            label="Seats"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            error={errors.seatsAvailable?.message}
            {...register('seatsAvailable')}
          />
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending
              ? 'Saving…'
              : mode === 'create'
                ? 'Create event'
                : 'Save changes'}
          </Button>
          <Link
            to="/admin/events"
            className="inline-flex min-h-11 items-center rounded-sm px-4 py-2 font-semibold text-midnight hover:bg-midnight/10"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  )
}
