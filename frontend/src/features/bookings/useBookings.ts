import { useQuery } from '@tanstack/react-query'
import { listMyBookings } from '../../api/bookings'
import { useAuth } from '../../auth/AuthContext'

export function useBookings() {
  const { token } = useAuth()

  return useQuery({
    queryKey: ['bookings'],
    queryFn: () => listMyBookings(token),
    enabled: Boolean(token),
  })
}
