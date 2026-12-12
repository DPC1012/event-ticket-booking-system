import { prisma } from './client';
import { errors } from '../../domain/errors';
import { isEventUpcoming } from '../../domain/eventRules';
import type {
  BookTicketsInput,
  BookingRecord,
  BookingRepository,
  CancelBookingInput,
} from '../../application/ports';

export class PrismaBookingRepository implements BookingRepository {
  async bookAtomically(input: BookTicketsInput): Promise<BookingRecord> {
    return prisma.$transaction(async (tx) => {
      const event = await tx.event.findUnique({ where: { id: input.eventId } });

      if (!event) {
        throw errors.notFound('Event not found');
      }

      if (!isEventUpcoming(event.dateTime, input.now)) {
        throw errors.conflict('EVENT_STARTED', 'This event has already started');
      }

      const reserved = await tx.event.updateMany({
        where: {
          id: input.eventId,
          seatsAvailable: { gte: input.tickets },
        },
        data: { seatsAvailable: { decrement: input.tickets } },
      });

      if (reserved.count === 0) {
        throw errors.conflict('INSUFFICIENT_SEATS', 'Not enough seats available');
      }

      return tx.booking.create({
        data: {
          userId: input.userId,
          eventId: input.eventId,
          tickets: input.tickets,
          totalPriceCents: event.ticketPriceCents * input.tickets,
        },
        include: { event: true },
      });
    });
  }

  async findByUser(userId: string): Promise<BookingRecord[]> {
    return prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    });
  }

  async cancelAtomically(input: CancelBookingInput): Promise<BookingRecord> {
    return prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: input.bookingId },
        include: { event: true },
      });

      if (!booking) {
        throw errors.notFound('Booking not found');
      }

      if (booking.userId !== input.userId) {
        throw errors.forbidden('You can only cancel your own bookings');
      }

      if (booking.status === 'CANCELLED') {
        throw errors.conflict('BOOKING_ALREADY_CANCELLED', 'This booking is already cancelled');
      }

      if (!isEventUpcoming(booking.event.dateTime, input.now)) {
        throw errors.conflict('EVENT_STARTED', 'This event has already started');
      }

      const cancelled = await tx.booking.updateMany({
        where: { id: input.bookingId, userId: input.userId, status: 'CONFIRMED' },
        data: { status: 'CANCELLED' },
      });

      if (cancelled.count === 0) {
        throw errors.conflict('BOOKING_ALREADY_CANCELLED', 'This booking is already cancelled');
      }

      await tx.event.update({
        where: { id: booking.eventId },
        data: { seatsAvailable: { increment: booking.tickets } },
      });

      return tx.booking.findUniqueOrThrow({
        where: { id: input.bookingId },
        include: { event: true },
      });
    });
  }
}
