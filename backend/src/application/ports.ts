import type { BookingStatus, Role } from '@prisma/client';
import { fromCents } from '../domain/money';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  createdAt: Date;
}

export type PublicUser = Omit<UserRecord, 'passwordHash'>;

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
  role?: Role;
}

export interface UserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  create(input: CreateUserInput): Promise<UserRecord>;
}

export function toPublicUser(user: UserRecord): PublicUser {
  const { passwordHash: _passwordHash, ...publicUser } = user;
  return publicUser;
}

export interface EventRecord {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPriceCents: number;
  seatsAvailable: number;
  createdAt: Date;
  updatedAt: Date;
}

export type EventView = Omit<EventRecord, 'ticketPriceCents'> & { ticketPrice: number };

export interface NewEventInput {
  code: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPriceCents: number;
  seatsAvailable: number;
}

export interface EventRepository {
  create(input: NewEventInput): Promise<EventRecord>;
  findById(id: string): Promise<EventRecord | null>;
  findUpcoming(filters: EventFilters, now: Date): Promise<EventRecord[]>;
  findAll(filters: EventFilters): Promise<EventRecord[]>;
  update(id: string, input: Partial<NewEventInput>): Promise<EventRecord>;
  delete(id: string): Promise<void>;
  hasBookings(eventId: string): Promise<boolean>;
  addSeats(id: string, seats: number): Promise<EventRecord>;
}

export interface EventFilters {
  name?: string;
  venue?: string;
  category?: string;
  dateFrom?: Date;
  dateTo?: Date;
  minPriceCents?: number;
  maxPriceCents?: number;
}

export function toEventView(event: EventRecord): EventView {
  const { ticketPriceCents, ...rest } = event;
  return { ...rest, ticketPrice: fromCents(ticketPriceCents) };
}

export interface BookingRecord {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPriceCents: number;
  bookedAt: Date;
  status: BookingStatus;
  event?: EventRecord;
}

export type BookingView = Omit<BookingRecord, 'totalPriceCents' | 'event'> & {
  totalPrice: number;
  event?: EventView;
};

export interface BookTicketsInput {
  userId: string;
  eventId: string;
  tickets: number;
  now: Date;
}

export interface CancelBookingInput {
  bookingId: string;
  userId: string;
  now: Date;
}

export interface BookingRepository {
  bookAtomically(input: BookTicketsInput): Promise<BookingRecord>;
  findByUser(userId: string): Promise<BookingRecord[]>;
  cancelAtomically(input: CancelBookingInput): Promise<BookingRecord>;
}

export function toBookingView(booking: BookingRecord): BookingView {
  const { totalPriceCents, event, ...rest } = booking;
  return {
    ...rest,
    totalPrice: fromCents(totalPriceCents),
    ...(event ? { event: toEventView(event) } : {}),
  };
}
