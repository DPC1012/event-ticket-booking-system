import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/infrastructure/prisma/client';
import { resetDatabase } from '../helpers/db';
import { createAdmin, createEvent, pastIso, registerUser } from '../helpers/factories';

async function book(token: string, eventId: string, tickets = 3) {
  const res = await request(app)
    .post(`/api/events/${eventId}/book`)
    .set('Authorization', `Bearer ${token}`)
    .send({ tickets });

  if (res.status !== 201) {
    throw new Error(`booking failed: ${res.status} ${JSON.stringify(res.body)}`);
  }

  return res.body.booking as { id: string };
}

describe('POST /api/bookings/:id/cancel', () => {
  beforeEach(resetDatabase);

  it('lets the owner cancel before the event and restores the seats', async () => {
    const { token: adminToken } = await createAdmin();
    const { event } = await createEvent(adminToken, { seatsAvailable: 10 });
    const { token } = await registerUser();
    const booking = await book(token, event!.id, 3);

    const res = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.booking.status).toBe('CANCELLED');
    expect(res.body.booking.id).toBe(booking.id);

    expect((await prisma.event.findUnique({ where: { id: event!.id } }))?.seatsAvailable).toBe(10);
    expect(await prisma.booking.count()).toBe(1);
  });

  it('forbids cancelling another user booking', async () => {
    const { token: adminToken } = await createAdmin();
    const { event } = await createEvent(adminToken, { seatsAvailable: 10 });
    const owner = await registerUser({ email: 'owner@test.dev' });
    const other = await registerUser({ email: 'other@test.dev' });
    const booking = await book(owner.token, event!.id, 2);

    const res = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${other.token}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    expect((await prisma.event.findUnique({ where: { id: event!.id } }))?.seatsAvailable).toBe(8);

    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(stored.status).toBe('CONFIRMED');
  });

  it('refuses a second cancellation and restores seats only once', async () => {
    const { token: adminToken } = await createAdmin();
    const { event } = await createEvent(adminToken, { seatsAvailable: 10 });
    const { token } = await registerUser();
    const booking = await book(token, event!.id, 3);

    const first = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${token}`);
    expect(first.status).toBe(200);

    const second = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${token}`);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');

    expect((await prisma.event.findUnique({ where: { id: event!.id } }))?.seatsAvailable).toBe(10);
  });

  it('refuses cancellation after the event started', async () => {
    const { token: adminToken } = await createAdmin();
    const { event } = await createEvent(adminToken, { seatsAvailable: 10 });
    const { token } = await registerUser();
    const booking = await book(token, event!.id, 2);

    await prisma.event.update({ where: { id: event!.id }, data: { dateTime: new Date(pastIso()) } });

    const res = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_STARTED');
    expect((await prisma.event.findUnique({ where: { id: event!.id } }))?.seatsAvailable).toBe(8);

    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(stored.status).toBe('CONFIRMED');
  });

  it('returns 404 for an unknown booking and 401 without a token', async () => {
    const { token } = await registerUser();

    const unknown = await request(app)
      .post('/api/bookings/00000000-0000-0000-0000-000000000000/cancel')
      .set('Authorization', `Bearer ${token}`);
    expect(unknown.status).toBe(404);

    const anonymous = await request(app).post(
      '/api/bookings/00000000-0000-0000-0000-000000000000/cancel',
    );
    expect(anonymous.status).toBe(401);
  });
});
