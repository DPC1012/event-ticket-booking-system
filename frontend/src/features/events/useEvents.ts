import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useAuth } from '../../auth/AuthContext'
import { listEvents, type EventFilters } from '../../api/events'

export function useEvents(filters: EventFilters) {
  const { token } = useAuth()

  return useQuery({
    queryKey: ['events', filters],
    queryFn: ({ signal }) => listEvents(filters, token, signal),
    placeholderData: keepPreviousData,
    enabled: Boolean(token),
  })
}
