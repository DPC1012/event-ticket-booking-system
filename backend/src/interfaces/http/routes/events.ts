import { Router } from 'express';
import { bookingService, eventService } from '../../../container';
import { errors } from '../../../domain/errors';
import { AuthRequest, requireAdmin, requireAuth } from '../middleware/auth';
import { bookTicketsSchema } from '../schemas/booking';
import {
  addSeatsSchema,
  createEventSchema,
  listEventsSchema,
  searchEventsSchema,
  updateEventSchema,
} from '../schemas/event';
import { parseBody, parseQuery } from '../validation';

export const eventsRouter = Router();

eventsRouter.post('/', requireAuth, requireAdmin, async (req, res) => {
  const input = parseBody(createEventSchema, req.body);
  const event = await eventService.create(input);

  res.status(201).json({ event });
});

eventsRouter.get('/', requireAuth, async (req: AuthRequest, res) => {
  const { includePast } = parseQuery(listEventsSchema, req.query);

  if (includePast && req.user?.role !== 'ADMIN') {
    throw errors.forbidden('Admin access required');
  }

  const events = await eventService.list(includePast);

  res.status(200).json({ events });
});

eventsRouter.get('/search', requireAuth, async (req, res) => {
  const filters = parseQuery(searchEventsSchema, req.query);
  const events = await eventService.search(filters);

  res.status(200).json({ events });
});

eventsRouter.get('/:id', requireAuth, async (req, res) => {
  const event = await eventService.getById(req.params.id);

  res.status(200).json({ event });
});

eventsRouter.put('/:id', requireAuth, requireAdmin, async (req, res) => {
  const input = parseBody(updateEventSchema, req.body);
  const event = await eventService.update(req.params.id, input);

  res.status(200).json({ event });
});

eventsRouter.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  await eventService.delete(req.params.id);

  res.status(200).json({ message: 'Event deleted' });
});

eventsRouter.post('/:id/add-seats', requireAuth, requireAdmin, async (req, res) => {
  const { seats } = parseBody(addSeatsSchema, req.body);
  const event = await eventService.addSeats(req.params.id, seats);

  res.status(200).json({ event });
});

eventsRouter.post('/:id/book', requireAuth, async (req: AuthRequest<{ id: string }>, res) => {
  const { tickets } = parseBody(bookTicketsSchema, req.body);
  const booking = await bookingService.book(req.user!.id, req.params.id, tickets);

  res.status(201).json({ booking });
});
