import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/infrastructure/prisma/client';
import { resetDatabase } from '../helpers/db';
import { createAdmin, createEvent, futureIso, registerUser } from '../helpers/factories';

describe('PUT /api/events/:id', () => {
  beforeEach(resetDatabase);

  it('lets an admin update every editable field', async () => {
    const { token } = await createAdmin();
    const { event } = await createEvent(token, { code: 'GIG-1', name: 'Old Name' });

    const res = await request(app)
      .put(`/api/events/${event?.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        code: 'GIG-1-B',
        name: 'New Name',
        venue: 'New Venue',
        category: 'sports',
        dateTime: futureIso(20 * 86_400_000),
        ticketPrice: 99.99,
        seatsAvailable: 42,
      });

    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({
      code: 'GIG-1-B',
      name: 'New Name',
      venue: 'New Venue',
      category: 'sports',
      ticketPrice: 99.99,
      seatsAvailable: 42,
    });
    expect(res.body.event.ticketPriceCents).toBeUndefined();
  });

  it('allows keeping the same code with different casing', async () => {
    const { token } = await createAdmin();
    const { event } = await createEvent(token, { code: 'GIG-1' });

    const res = await request(app)
      .put(`/api/events/${event?.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ code: ' gig-1 ' });

    expect(res.status).toBe(200);
    expect(res.body.event.code).toBe('GIG-1');
  });

  it('rejects taking another event code', async () => {
    const { token } = await createAdmin();
    const { event } = await createEvent(token, { code: 'GIG-1' });
    await createEvent(token, { code: 'GIG-2' });

    const res = await request(app)
      .put(`/api/events/${event?.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'gig-2' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE_EVENT_CODE');
  });

  it('rejects non-admins, unknown ids, empty bodies, and fractional cents', async () => {
    const { token: adminToken } = await createAdmin();
    const { event } = await createEvent(adminToken);
    const { token: userToken } = await registerUser();

    const asUser = await request(app)
      .put(`/api/events/${event?.id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Nope' });
    expect(asUser.status).toBe(403);

    const unknown = await request(app)
      .put('/api/events/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Ghost' });
    expect(unknown.status).toBe(404);

    const empty = await request(app)
      .put(`/api/events/${event?.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(empty.status).toBe(400);

    const fractional = await request(app)
      .put(`/api/events/${event?.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketPrice: 10.999 });
    expect(fractional.status).toBe(400);

    expect(await prisma.event.count()).toBe(1);
  });
});
