import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/infrastructure/prisma/client';
import { resetDatabase } from '../helpers/db';
import { createAdmin, createEvent, registerUser } from '../helpers/factories';

async function book(token: string, eventId: string, tickets: number) {
  const res = await request(app)
    .post(`/api/events/${eventId}/book`)
    .set('Authorization', `Bearer ${token}`)
    .send({ tickets });

  if (res.status !== 201) {
    throw new Error(`booking failed: ${res.status} ${JSON.stringify(res.body)}`);
  }

  return res.body.booking as { id: string };
}

describe('GET /api/bookings/me', () => {
  beforeEach(resetDatabase);

  it('returns only the caller bookings, newest first, with the embedded event', async () => {
    const { token: adminToken } = await createAdmin();
    const { event } = await createEvent(adminToken, { name: 'Shared Event', seatsAvailable: 20 });

    const first = await registerUser({ email: 'first@test.dev' });
    const second = await registerUser({ email: 'second@test.dev' });

    const firstBooking = await book(first.token, event!.id, 2);
    const secondBooking = await book(second.token, event!.id, 1);

    await prisma.booking.update({
      where: { id: firstBooking.id },
      data: { bookedAt: new Date(Date.now() - 3_600_000) },
    });

    const res = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${first.token}`);

    expect(res.status).toBe(200);
    expect(res.body.bookings).toHaveLength(1);
    expect(res.body.bookings[0].id).toBe(firstBooking.id);
    expect(res.body.bookings[0].event.name).toBe('Shared Event');
    expect(res.body.bookings[0].totalPriceCents).toBeUndefined();

    const secondRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${second.token}`);
    expect(secondRes.body.bookings.map((booking: { id: string }) => booking.id)).toEqual([
      secondBooking.id,
    ]);
  });

  it('keeps cancelled bookings in the history', async () => {
    const { token: adminToken } = await createAdmin();
    const { event } = await createEvent(adminToken, { seatsAvailable: 5 });
    const { token } = await registerUser();

    const booking = await book(token, event!.id, 1);

    await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const res = await request(app).get('/api/bookings/me').set('Authorization', `Bearer ${token}`);

    expect(res.body.bookings).toHaveLength(1);
    expect(res.body.bookings[0].status).toBe('CANCELLED');
  });

  it('rejects anonymous callers', async () => {
    const res = await request(app).get('/api/bookings/me');

    expect(res.status).toBe(401);
  });
});
