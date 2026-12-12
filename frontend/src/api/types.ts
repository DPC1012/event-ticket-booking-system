export type Role = 'USER' | 'ADMIN'

export type BookingStatus = 'CONFIRMED' | 'CANCELLED'

export interface User {
  id: string
  name: string
  email: string
  role: Role
  createdAt: string
}

export interface Event {
  id: string
  code: string
  name: string
  venue: string
  category: string
  dateTime: string
  ticketPrice: number
  seatsAvailable: number
  createdAt: string
  updatedAt: string
}

export interface Booking {
  id: string
  userId: string
  eventId: string
  tickets: number
  totalPrice: number
  bookedAt: string
  status: BookingStatus
  event?: Event
}

export interface AuthResponse {
  user: User
  token: string
}

export interface ApiErrorBody {
  error: {
    code: string
    message: string
    details?: unknown
  }
}
