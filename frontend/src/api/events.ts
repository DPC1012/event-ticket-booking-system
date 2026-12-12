import { apiFetch } from './client'
import type { Event } from './types'

export interface EventFilters {
  name?: string
  venue?: string
  category?: string
  dateFrom?: string
  dateTo?: string
  minPrice?: string
  maxPrice?: string
}

function isBlank(value: string | undefined): boolean {
  return !value || value.trim() === ''
}

export function hasFilters(filters: EventFilters): boolean {
  return Object.values(filters).some((value) => !isBlank(value))
}

export function buildSearchParams(filters: EventFilters): URLSearchParams {
  const params = new URLSearchParams()

  if (!isBlank(filters.name)) params.set('name', filters.name!.trim())
  if (!isBlank(filters.venue)) params.set('venue', filters.venue!.trim())
  if (!isBlank(filters.category)) params.set('category', filters.category!.trim())
  if (!isBlank(filters.dateFrom)) params.set('dateFrom', `${filters.dateFrom}T00:00:00.000Z`)
  if (!isBlank(filters.dateTo)) params.set('dateTo', `${filters.dateTo}T23:59:59.999Z`)
  if (!isBlank(filters.minPrice)) params.set('minPrice', filters.minPrice!.trim())
  if (!isBlank(filters.maxPrice)) params.set('maxPrice', filters.maxPrice!.trim())

  return params
}

export async function listEvents(
  filters: EventFilters,
  token: string | null,
  signal?: AbortSignal,
): Promise<Event[]> {
  const params = buildSearchParams(filters)
  const path = hasFilters(filters) ? `/events/search?${params.toString()}` : '/events'
  const data = await apiFetch<{ events: Event[] }>(path, { signal }, token)

  return data.events
}

export interface EventInput {
  code: string
  name: string
  venue: string
  category: string
  dateTime: string
  ticketPrice: number
  seatsAvailable: number
}

export type EventUpdate = Partial<EventInput>

export async function listAdminEvents(token: string | null): Promise<Event[]> {
  const data = await apiFetch<{ events: Event[] }>('/events?includePast=true', {}, token)

  return data.events
}

export async function getEvent(id: string, token: string | null): Promise<Event> {
  const data = await apiFetch<{ event: Event }>(`/events/${id}`, {}, token)

  return data.event
}

export async function createEvent(input: EventInput, token: string | null): Promise<Event> {
  const data = await apiFetch<{ event: Event }>(
    '/events',
    { method: 'POST', body: input },
    token,
  )

  return data.event
}

export async function updateEvent(
  id: string,
  input: EventUpdate,
  token: string | null,
): Promise<Event> {
  const data = await apiFetch<{ event: Event }>(
    `/events/${id}`,
    { method: 'PUT', body: input },
    token,
  )

  return data.event
}

export async function deleteEvent(id: string, token: string | null): Promise<void> {
  await apiFetch<{ message: string }>(`/events/${id}`, { method: 'DELETE' }, token)
}

export async function addSeats(
  id: string,
  seats: number,
  token: string | null,
): Promise<Event> {
  const data = await apiFetch<{ event: Event }>(
    `/events/${id}/add-seats`,
    { method: 'POST', body: { seats } },
    token,
  )

  return data.event
}
