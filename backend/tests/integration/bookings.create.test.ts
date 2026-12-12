import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/infrastructure/prisma/client';
import { resetDatabase } from '../helpers/db';
import { createAdmin, createEvent, pastIso, registerUser } from '../helpers/factories';

describe('POST /api/events/:id/book', () => {
  beforeEach(resetDatabase);

  it('books tickets atomically and snapshots the price', async () => {
    const { token: adminToken } = await createAdmin();
    const { event } = await createEvent(adminToken, { ticketPrice: 25.5, seatsAvailable: 10 });
    const { token, user } = await registerUser();

    const res = await request(app)
      .post(`/api/events/${event?.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 2 });

    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({
      userId: user?.id,
      eventId: event?.id,
      tickets: 2,
      totalPrice: 51,
      status: 'CONFIRMED',
    });
    expect(typeof res.body.booking.bookedAt).toBe('string');
    expect(res.body.booking.totalPriceCents).toBeUndefined();

    expect((await prisma.event.findUnique({ where: { id: event!.id } }))?.seatsAvailable).toBe(8);
    expect(await prisma.booking.count()).toBe(1);

    await prisma.event.update({ where: { id: event!.id }, data: { ticketPriceCents: 9900 } });
    const stored = await prisma.booking.findFirstOrThrow();
    expect(stored.totalPriceCents).toBe(5100);
  });

  it.each([
    ['zero', 0],
    ['negative', -1],
    ['fractional', 1.5],
    ['string', '2'],
    ['missing', undefined],
  ])('rejects %s tickets without touching seats', async (_label, tickets) => {
    const { token: adminToken } = await createAdmin();
    const { event } = await createEvent(adminToken, { seatsAvailable: 10 });
    const { token } = await registerUser();

    const res = await request(app)
      .post(`/api/events/${event?.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send(tickets === undefined ? {} : { tickets });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect((await prisma.event.findUnique({ where: { id: event!.id } }))?.seatsAvailable).toBe(10);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('rejects booking more tickets than available without touching seats', async () => {
    const { token: adminToken } = await createAdmin();
    const { event } = await createEvent(adminToken, { seatsAvailable: 3 });
    const { token } = await registerUser();

    const res = await request(app)
      .post(`/api/events/${event?.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 4 });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INSUFFICIENT_SEATS');
    expect((await prisma.event.findUnique({ where: { id: event!.id } }))?.seatsAvailable).toBe(3);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('rejects booking a past event without touching seats', async () => {
    const { token: adminToken } = await createAdmin();
    const { event } = await createEvent(adminToken, { seatsAvailable: 5, dateTime: pastIso() });
    const { token } = await registerUser();

    const res = await request(app)
      .post(`/api/events/${event?.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 1 });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_STARTED');
    expect((await prisma.event.findUnique({ where: { id: event!.id } }))?.seatsAvailable).toBe(5);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('returns 404 for an unknown event and 401 without a token', async () => {
    const { token } = await registerUser();
    const { token: adminToken } = await createAdmin();
    const { event } = await createEvent(adminToken);

    const unknown = await request(app)
      .post('/api/events/00000000-0000-0000-0000-000000000000/book')
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 1 });
    expect(unknown.status).toBe(404);

    const anonymous = await request(app)
      .post(`/api/events/${event?.id}/book`)
      .send({ tickets: 1 });
    expect(anonymous.status).toBe(401);
  });
});
