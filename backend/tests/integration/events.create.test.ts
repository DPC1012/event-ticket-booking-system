import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/infrastructure/prisma/client';
import { resetDatabase } from '../helpers/db';
import { createAdmin, createEvent, registerUser } from '../helpers/factories';

describe('POST /api/events', () => {
  beforeEach(resetDatabase);

  it('lets an admin create an event and returns major-unit prices', async () => {
    const { token } = await createAdmin();

    const { res, body } = await createEvent(token, {
      code: '  gig-1 ',
      name: 'Summer Gig',
      ticketPrice: 25.5,
      seatsAvailable: 120,
    });

    expect(res.status).toBe(201);
    expect(res.body.event).toMatchObject({
      code: 'GIG-1',
      name: 'Summer Gig',
      venue: 'Test Venue',
      category: 'concert',
      ticketPrice: 25.5,
      seatsAvailable: 120,
    });
    expect(res.body.event.ticketPriceCents).toBeUndefined();
    expect(res.body.event.id).toBeTruthy();
    expect(body.code).toBe('  gig-1 ');
    expect(await prisma.event.count()).toBe(1);
  });

  it('rejects a non-admin user and an anonymous caller', async () => {
    const { token: userToken } = await registerUser();

    const asUser = await createEvent(userToken);
    expect(asUser.res.status).toBe(403);
    expect(asUser.res.body.error.code).toBe('FORBIDDEN');

    const anonymous = await request(app).post('/api/events').send({
      code: 'ANON-1',
      name: 'Anon',
      venue: 'Nowhere',
      category: 'concert',
      dateTime: new Date(Date.now() + 86_400_000).toISOString(),
      ticketPrice: 10,
      seatsAvailable: 5,
    });
    expect(anonymous.status).toBe(401);

    expect(await prisma.event.count()).toBe(0);
  });

  it('rejects a duplicate event code regardless of case and whitespace', async () => {
    const { token } = await createAdmin();
    await createEvent(token, { code: 'GIG-1' });

    const duplicate = await createEvent(token, { code: '  gig-1 ' });

    expect(duplicate.res.status).toBe(409);
    expect(duplicate.res.body.error.code).toBe('DUPLICATE_EVENT_CODE');
    expect(await prisma.event.count()).toBe(1);
  });

  it.each([
    ['missing name', { name: undefined }],
    ['negative price', { ticketPrice: -1 }],
    ['fractional-cent price', { ticketPrice: 10.999 }],
    ['negative seats', { seatsAvailable: -5 }],
    ['invalid date', { dateTime: 'not-a-date' }],
    ['fractional seats', { seatsAvailable: 2.5 }],
  ])('rejects %s without creating anything', async (_label, overrides) => {
    const { token } = await createAdmin();

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        code: 'BAD-1',
        name: 'Bad Event',
        venue: 'Somewhere',
        category: 'concert',
        dateTime: new Date(Date.now() + 86_400_000).toISOString(),
        ticketPrice: 10,
        seatsAvailable: 10,
        ...overrides,
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await prisma.event.count()).toBe(0);
  });
});
