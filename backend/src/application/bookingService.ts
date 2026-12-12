import { assertValidTicketCount } from '../domain/bookingRules';
import {
  toBookingView,
  type BookingRepository,
  type BookingView,
} from './ports';

export class BookingService {
  constructor(private readonly bookings: BookingRepository) {}

  async book(userId: string, eventId: string, tickets: number): Promise<BookingView> {
    assertValidTicketCount(tickets);

    const booking = await this.bookings.bookAtomically({
      userId,
      eventId,
      tickets,
      now: new Date(),
    });

    return toBookingView(booking);
  }

  async listMine(userId: string): Promise<BookingView[]> {
    const bookings = await this.bookings.findByUser(userId);
    return bookings.map(toBookingView);
  }

  async cancel(userId: string, bookingId: string): Promise<BookingView> {
    const booking = await this.bookings.cancelAtomically({
      bookingId,
      userId,
      now: new Date(),
    });

    return toBookingView(booking);
  }
}
