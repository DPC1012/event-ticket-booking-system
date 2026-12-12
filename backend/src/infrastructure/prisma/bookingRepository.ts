import { prisma } from './client';
import { errors } from '../../domain/errors';
import { isEventUpcoming } from '../../domain/eventRules';
import type { BookTicketsInput, BookingRecord, BookingRepository } from '../../application/ports';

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
}
