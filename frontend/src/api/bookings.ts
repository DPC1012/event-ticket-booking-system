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

export async function listMyBookings(token: string | null): Promise<Booking[]> {
  const data = await apiFetch<{ bookings: Booking[] }>('/bookings/me', {}, token)

  return data.bookings
}

export async function cancelBooking(id: string, token: string | null): Promise<Booking> {
  const data = await apiFetch<{ booking: Booking }>(
    `/bookings/${id}/cancel`,
    { method: 'POST' },
    token,
  )

  return data.booking
}
