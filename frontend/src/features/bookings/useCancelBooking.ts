import { useMutation, useQueryClient } from '@tanstack/react-query'
import { cancelBooking } from '../../api/bookings'
import { useAuth } from '../../auth/AuthContext'
import { useToast } from '../../components/ToastProvider'

export function useCancelBooking() {
  const { token } = useAuth()
  const queryClient = useQueryClient()
  const { addToast } = useToast()

  return useMutation({
    mutationFn: (id: string) => cancelBooking(id, token),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['bookings'] })
      void queryClient.invalidateQueries({ queryKey: ['events'] })
      addToast({ type: 'success', message: 'Booking cancelled.' })
    },
  })
}
