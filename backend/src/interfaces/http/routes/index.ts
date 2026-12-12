import { Router } from 'express';
import { authRouter } from './auth';
import { eventsRouter } from './events';

export const router = Router();

router.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

router.use('/auth', authRouter);
router.use('/events', eventsRouter);
