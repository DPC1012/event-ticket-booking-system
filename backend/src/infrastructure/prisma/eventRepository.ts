import { prisma } from './client';
import { isPrismaError } from './prismaErrors';
import { errors } from '../../domain/errors';
import type { EventRecord, EventRepository, NewEventInput } from '../../application/ports';

export class PrismaEventRepository implements EventRepository {
  async create(input: NewEventInput): Promise<EventRecord> {
    try {
      return await prisma.event.create({ data: input });
    } catch (error) {
      if (isPrismaError(error, 'P2002')) {
        throw errors.conflict('DUPLICATE_EVENT_CODE', 'An event with that code already exists');
      }
      throw error;
    }
  }
}
