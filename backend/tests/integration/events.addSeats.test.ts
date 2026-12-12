import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/infrastructure/prisma/client';
import { resetDatabase } from '../helpers/db';
import { createAdmin, createEvent, registerUser } from '../helpers/factories';

describe('POST /api/events/:id/add-seats', () => {
  beforeEach(resetDatabase);

  it('lets an admin add seats', async () => {
    const { token } = await createAdmin();
    const { event } = await createEvent(token, { seatsAvailable: 100 });

    const res = await request(app)
      .post(`/api/events/${event?.id}/add-seats`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 50 });

    expect(res.status).toBe(200);
    expect(res.body.event.seatsAvailable).toBe(150);
    expect((await prisma.event.findUnique({ where: { id: event!.id } }))?.seatsAvailable).toBe(150);
  });

  it.each([['zero', 0], ['negative', -5], ['fractional', 2.5]])(
    'rejects %s seats without changing availability',
    async (_label, seats) => {
      const { token } = await createAdmin();
      const { event } = await createEvent(token, { seatsAvailable: 100 });

      const res = await request(app)
        .post(`/api/events/${event?.id}/add-seats`)
        .set('Authorization', `Bearer ${token}`)
        .send({ seats });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect((await prisma.event.findUnique({ where: { id: event!.id } }))?.seatsAvailable).toBe(100);
    },
  );

  it('rejects non-admins and unknown events', async () => {
    const { token: adminToken } = await createAdmin();
    const { event } = await createEvent(adminToken);
    const { token: userToken } = await registerUser();

    const asUser = await request(app)
      .post(`/api/events/${event?.id}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 10 });
    expect(asUser.status).toBe(403);

    const unknown = await request(app)
      .post('/api/events/00000000-0000-0000-0000-000000000000/add-seats')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 10 });
    expect(unknown.status).toBe(404);
  });
});
