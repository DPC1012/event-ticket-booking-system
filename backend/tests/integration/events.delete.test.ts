import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/infrastructure/prisma/client';
import { resetDatabase } from '../helpers/db';
import { createAdmin, createEvent, registerUser } from '../helpers/factories';

async function bookDirectly(userId: string, eventId: string, status: 'CONFIRMED' | 'CANCELLED' = 'CONFIRMED') {
  return prisma.booking.create({
    data: { userId, eventId, tickets: 1, totalPriceCents: 1000, status },
  });
}

describe('DELETE /api/events/:id', () => {
  beforeEach(resetDatabase);

  it('lets an admin delete an event with no bookings', async () => {
    const { token } = await createAdmin();
    const { event } = await createEvent(token);

    const res = await request(app)
      .delete(`/api/events/${event?.id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.message).toBeTruthy();
    expect(await prisma.event.count()).toBe(0);
  });

  it('refuses to delete an event with a confirmed booking', async () => {
    const { token, user } = await createAdmin();
    const { event } = await createEvent(token);
    await bookDirectly(user.id, event!.id);

    const res = await request(app)
      .delete(`/api/events/${event?.id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_HAS_BOOKINGS');
    expect(await prisma.event.count()).toBe(1);
    expect(await prisma.booking.count()).toBe(1);
  });

  it('refuses to delete an event whose only booking is cancelled', async () => {
    const { token, user } = await createAdmin();
    const { event } = await createEvent(token);
    await bookDirectly(user.id, event!.id, 'CANCELLED');

    const res = await request(app)
      .delete(`/api/events/${event?.id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_HAS_BOOKINGS');
    expect(await prisma.event.count()).toBe(1);
    expect(await prisma.booking.count()).toBe(1);
  });

  it('rejects non-admins and unknown ids', async () => {
    const { token: adminToken } = await createAdmin();
    const { event } = await createEvent(adminToken);
    const { token: userToken } = await registerUser();

    const asUser = await request(app)
      .delete(`/api/events/${event?.id}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(asUser.status).toBe(403);

    const unknown = await request(app)
      .delete('/api/events/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(unknown.status).toBe(404);
  });
});
