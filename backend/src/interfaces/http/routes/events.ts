import { Router } from 'express';
import { eventService } from '../../../container';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { createEventSchema } from '../schemas/event';
import { parseBody } from '../validation';

export const eventsRouter = Router();

eventsRouter.post('/', requireAuth, requireAdmin, async (req, res) => {
  const input = parseBody(createEventSchema, req.body);
  const event = await eventService.create(input);

  res.status(201).json({ event });
});
