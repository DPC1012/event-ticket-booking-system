import { apiFetch } from './client'
import type { Booking } from './types'

export async function bookTickets(
  eventId: string,
  tickets: number,
  token: string | null,
): Promise<Booking> {
  const data = await apiFetch<{ booking: Booking }>(
    `/events/${eventId}/book`,
    { method: 'POST', body: { tickets } },
    token,
  )

  return data.booking
}
