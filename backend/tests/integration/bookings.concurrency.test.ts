import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/infrastructure/prisma/client';
import { resetDatabase } from '../helpers/db';
import { createAdmin, createEvent, registerUser } from '../helpers/factories';

describe('booking concurrency', () => {
  beforeEach(resetDatabase);

  it('never oversells the last seats under parallel bookings', async () => {
    const { token: adminToken } = await createAdmin();
    const { event } = await createEvent(adminToken, { seatsAvailable: 5, ticketPrice: 25.5 });
    const { token } = await registerUser();

    const attempts = await Promise.all(
      Array.from({ length: 20 }, () =>
        request(app)
          .post(`/api/events/${event?.id}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: 1 }),
      ),
    );

    const created = attempts.filter((res) => res.status === 201);
    const rejected = attempts.filter((res) => res.status === 409);

    expect(created).toHaveLength(5);
    expect(rejected).toHaveLength(15);
    expect(rejected.every((res) => res.body.error.code === 'INSUFFICIENT_SEATS')).toBe(true);

    expect((await prisma.event.findUnique({ where: { id: event!.id } }))?.seatsAvailable).toBe(0);
    expect(await prisma.booking.count()).toBe(5);

    const bookings = await prisma.booking.findMany();
    expect(bookings.every((booking) => booking.totalPriceCents === 2550)).toBe(true);
  }, 60_000);

  it('restores seats exactly once under parallel cancellations', async () => {
    const { token: adminToken } = await createAdmin();
    const { event } = await createEvent(adminToken, { seatsAvailable: 12 });
    const { token } = await registerUser();

    const bookingRes = await request(app)
      .post(`/api/events/${event?.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 2 });

    expect(bookingRes.status).toBe(201);
    const bookingId = bookingRes.body.booking.id as string;

    const attempts = await Promise.all(
      Array.from({ length: 10 }, () =>
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${token}`),
      ),
    );

    expect(attempts.filter((res) => res.status === 200)).toHaveLength(1);
    expect(attempts.filter((res) => res.status === 409)).toHaveLength(9);
    expect((await prisma.event.findUnique({ where: { id: event!.id } }))?.seatsAvailable).toBe(12);

    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
    expect(stored.status).toBe('CANCELLED');
  }, 60_000);
});
