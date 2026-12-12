import { useMutation, useQueryClient } from '@tanstack/react-query'
import { bookTickets } from '../../api/bookings'
import { useAuth } from '../../auth/AuthContext'
import { useToast } from '../../components/ToastProvider'

export function useBookTickets(eventId: string) {
  const { token } = useAuth()
  const queryClient = useQueryClient()
  const { addToast } = useToast()

  return useMutation({
    mutationFn: (tickets: number) => bookTickets(eventId, tickets, token),
    onSuccess: (booking) => {
      void queryClient.invalidateQueries({ queryKey: ['events'] })
      void queryClient.invalidateQueries({ queryKey: ['event', eventId] })
      void queryClient.invalidateQueries({ queryKey: ['bookings'] })

      const seats = booking.tickets === 1 ? 'seat' : 'seats'
      const name = booking.event?.name ?? 'the event'
      addToast({
        type: 'success',
        message: `Booked ${booking.tickets} ${seats} for ${name}.`,
        actionLabel: 'View your tickets',
        actionTo: '/bookings',
      })
    },
  })
}
