import type { Prisma } from '@prisma/client';
import { prisma } from './client';
import { isPrismaError } from './prismaErrors';
import { errors } from '../../domain/errors';
import type {
  EventFilters,
  EventRecord,
  EventRepository,
  NewEventInput,
} from '../../application/ports';

function buildWhere(filters: EventFilters, upcomingAfter?: Date): Prisma.EventWhereInput {
  const where: Prisma.EventWhereInput = {};

  if (upcomingAfter || filters.dateFrom || filters.dateTo) {
    where.dateTime = {
      ...(upcomingAfter ? { gt: upcomingAfter } : {}),
      ...(filters.dateFrom ? { gte: filters.dateFrom } : {}),
      ...(filters.dateTo ? { lte: filters.dateTo } : {}),
    };
  }

  if (filters.name) {
    where.name = { contains: filters.name, mode: 'insensitive' };
  }

  if (filters.venue) {
    where.venue = { contains: filters.venue, mode: 'insensitive' };
  }

  if (filters.category) {
    where.category = { equals: filters.category, mode: 'insensitive' };
  }

  if (filters.minPriceCents !== undefined || filters.maxPriceCents !== undefined) {
    where.ticketPriceCents = {
      ...(filters.minPriceCents !== undefined ? { gte: filters.minPriceCents } : {}),
      ...(filters.maxPriceCents !== undefined ? { lte: filters.maxPriceCents } : {}),
    };
  }

  return where;
}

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

  async findById(id: string): Promise<EventRecord | null> {
    return prisma.event.findUnique({ where: { id } });
  }

  async findUpcoming(filters: EventFilters, now: Date): Promise<EventRecord[]> {
    return prisma.event.findMany({
      where: buildWhere(filters, now),
      orderBy: { dateTime: 'asc' },
    });
  }

  async findAll(filters: EventFilters): Promise<EventRecord[]> {
    return prisma.event.findMany({
      where: buildWhere(filters),
      orderBy: { dateTime: 'asc' },
    });
  }
}
