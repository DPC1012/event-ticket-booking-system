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
