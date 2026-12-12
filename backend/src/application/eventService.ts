import { normalizeEventCode } from '../domain/eventRules';
import { toCents } from '../domain/money';
import { toEventView, type EventRepository, type EventView } from './ports';

export interface CreateEventInput {
  code: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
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
}
