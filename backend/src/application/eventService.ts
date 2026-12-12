import { errors } from '../domain/errors';
import { assertSeatCount, normalizeEventCode } from '../domain/eventRules';
import { toCents } from '../domain/money';
import {
  toEventView,
  type EventFilters,
  type EventRepository,
  type EventView,
  type NewEventInput,
} from './ports';

export interface CreateEventInput {
  code: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export interface SearchEventsInput {
  name?: string;
  venue?: string;
  category?: string;
  dateFrom?: string;
  dateTo?: string;
  minPrice?: number;
  maxPrice?: number;
}

export interface UpdateEventInput {
  code?: string;
  name?: string;
  venue?: string;
  category?: string;
  dateTime?: string;
  ticketPrice?: number;
  seatsAvailable?: number;
}

export class EventService {
  constructor(private readonly events: EventRepository) {}

  async create(input: CreateEventInput): Promise<EventView> {
    const event = await this.events.create({
      code: normalizeEventCode(input.code),
      name: input.name.trim(),
      venue: input.venue.trim(),
      category: input.category.trim(),
      dateTime: new Date(input.dateTime),
      ticketPriceCents: toCents(input.ticketPrice),
      seatsAvailable: input.seatsAvailable,
    });

    return toEventView(event);
  }

  async list(includePast: boolean): Promise<EventView[]> {
    const events = includePast
      ? await this.events.findAll({})
      : await this.events.findUpcoming({}, new Date());

    return events.map(toEventView);
  }

  async search(filters: SearchEventsInput): Promise<EventView[]> {
    const mapped: EventFilters = {
      name: filters.name,
      venue: filters.venue,
      category: filters.category,
      dateFrom: filters.dateFrom ? new Date(filters.dateFrom) : undefined,
      dateTo: filters.dateTo ? new Date(filters.dateTo) : undefined,
      minPriceCents: filters.minPrice === undefined ? undefined : toCents(filters.minPrice),
      maxPriceCents: filters.maxPrice === undefined ? undefined : toCents(filters.maxPrice),
    };

    const events = await this.events.findUpcoming(mapped, new Date());
    return events.map(toEventView);
  }

  async getById(id: string): Promise<EventView> {
    const event = await this.events.findById(id);

    if (!event) {
      throw errors.notFound('Event not found');
    }

    return toEventView(event);
  }

  async update(id: string, input: UpdateEventInput): Promise<EventView> {
    const data: Partial<NewEventInput> = {};

    if (input.code !== undefined) data.code = normalizeEventCode(input.code);
    if (input.name !== undefined) data.name = input.name.trim();
    if (input.venue !== undefined) data.venue = input.venue.trim();
    if (input.category !== undefined) data.category = input.category.trim();
    if (input.dateTime !== undefined) data.dateTime = new Date(input.dateTime);
    if (input.ticketPrice !== undefined) data.ticketPriceCents = toCents(input.ticketPrice);
    if (input.seatsAvailable !== undefined) data.seatsAvailable = input.seatsAvailable;

    const event = await this.events.update(id, data);
    return toEventView(event);
  }

  async delete(id: string): Promise<void> {
    const existing = await this.events.findById(id);

    if (!existing) {
      throw errors.notFound('Event not found');
    }

    if (await this.events.hasBookings(id)) {
      throw errors.conflict('EVENT_HAS_BOOKINGS', 'Cannot delete an event that has bookings');
    }

    await this.events.delete(id);
  }

  async addSeats(id: string, seats: number): Promise<EventView> {
    assertSeatCount(seats);

    const event = await this.events.addSeats(id, seats);
    return toEventView(event);
  }
}
