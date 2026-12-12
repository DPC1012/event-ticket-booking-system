import { Router } from 'express';
import { bookingService } from '../../../container';
import { AuthRequest, requireAuth } from '../middleware/auth';

export const bookingsRouter = Router();

bookingsRouter.get('/me', requireAuth, async (req: AuthRequest, res) => {
  const bookings = await bookingService.listMine(req.user!.id);

  res.status(200).json({ bookings });
});

bookingsRouter.post('/:id/cancel', requireAuth, async (req: AuthRequest<{ id: string }>, res) => {
  const booking = await bookingService.cancel(req.user!.id, req.params.id);

  res.status(200).json({ booking });
});
