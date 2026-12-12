import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  addSeats,
  createEvent,
  deleteEvent,
  getEvent,
  listAdminEvents,
  updateEvent,
  type EventInput,
  type EventUpdate,
} from '../../api/events'
import { useAuth } from '../../auth/AuthContext'
import { useToast } from '../../components/ToastProvider'

const ADMIN_EVENTS_KEY = ['events', { includePast: true }] as const

function useInvalidateEvents() {
  const queryClient = useQueryClient()

  return (eventId?: string) => {
    void queryClient.invalidateQueries({ queryKey: ['events'] })
    if (eventId) {
      void queryClient.invalidateQueries({ queryKey: ['event', eventId] })
    }
  }
}

export function useAdminEvents() {
  const { token } = useAuth()

  return useQuery({
    queryKey: ADMIN_EVENTS_KEY,
    queryFn: () => listAdminEvents(token),
    enabled: Boolean(token),
  })
}

export function useEvent(id: string | undefined) {
  const { token } = useAuth()

  return useQuery({
    queryKey: ['event', id],
    queryFn: () => getEvent(id!, token),
    enabled: Boolean(token && id),
  })
}

export function useCreateEvent() {
  const { token } = useAuth()
  const invalidate = useInvalidateEvents()
  const { addToast } = useToast()

  return useMutation({
    mutationFn: (input: EventInput) => createEvent(input, token),
    onSuccess: (event) => {
      invalidate(event.id)
      addToast({ type: 'success', message: 'Event created.' })
    },
  })
}

export function useUpdateEvent(id: string | undefined) {
  const { token } = useAuth()
  const invalidate = useInvalidateEvents()
  const { addToast } = useToast()

  return useMutation({
    mutationFn: (input: EventUpdate) => updateEvent(id!, input, token),
    onSuccess: (event) => {
      invalidate(event.id)
      addToast({ type: 'success', message: 'Event updated.' })
    },
  })
}

export function useDeleteEvent() {
  const { token } = useAuth()
  const invalidate = useInvalidateEvents()
  const { addToast } = useToast()

  return useMutation({
    mutationFn: (id: string) => deleteEvent(id, token),
    onSuccess: (_data, id) => {
      invalidate(id)
      addToast({ type: 'success', message: 'Event deleted.' })
    },
  })
}

export function useAddSeatsData(eventId: string) {
  const { token } = useAuth()
  const invalidate = useInvalidateEvents()
  const { addToast } = useToast()

  return useMutation({
    mutationFn: (seats: number) => addSeats(eventId, seats, token),
    onSuccess: (event) => {
      invalidate(event.id)
      addToast({ type: 'success', message: `${event.seatsAvailable} seats now available.` })
    },
  })
}
