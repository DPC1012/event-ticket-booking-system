import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app';
import { resetDatabase } from '../helpers/db';
import { createAdmin, createEvent, futureIso, pastIso, registerUser } from '../helpers/factories';

describe('event listing and detail', () => {
  beforeEach(resetDatabase);

  it('lists only upcoming events sorted by date for a user', async () => {
    const { token: adminToken } = await createAdmin();
    const later = await createEvent(adminToken, { name: 'Later', dateTime: futureIso(10 * 86_400_000) });
    const sooner = await createEvent(adminToken, { name: 'Sooner', dateTime: futureIso(2 * 86_400_000) });
    await createEvent(adminToken, { name: 'Past', dateTime: pastIso() });

    const { token } = await registerUser();
    const res = await request(app).get('/api/events').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.events.map((event: { name: string }) => event.name)).toEqual(['Sooner', 'Later']);
    expect(res.body.events.map((event: { id: string }) => event.id)).toEqual([
      sooner.event?.id,
      later.event?.id,
    ]);
  });

  it('lets an admin include past events but forbids it for users', async () => {
    const { token: adminToken } = await createAdmin();
    await createEvent(adminToken, { name: 'Past', dateTime: pastIso() });
    await createEvent(adminToken, { name: 'Future', dateTime: futureIso() });

    const adminRes = await request(app)
      .get('/api/events')
      .query({ includePast: 'true' })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.events).toHaveLength(2);

    const { token: userToken } = await registerUser();
    const userRes = await request(app)
      .get('/api/events')
      .query({ includePast: 'true' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(userRes.status).toBe(403);
    expect(userRes.body.error.code).toBe('FORBIDDEN');
  });

  it('returns a past event detail to an authenticated user', async () => {
    const { token: adminToken } = await createAdmin();
    const { event } = await createEvent(adminToken, { name: 'Already Happened', dateTime: pastIso() });
    const { token } = await registerUser();

    const res = await request(app)
      .get(`/api/events/${event?.id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.event.id).toBe(event?.id);
    expect(res.body.event.name).toBe('Already Happened');
    expect(res.body.event.ticketPrice).toBe(25.5);
  });

  it('returns 404 for an unknown event and 401 without a token', async () => {
    const { token } = await registerUser();

    const unknown = await request(app)
      .get('/api/events/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${token}`);
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('NOT_FOUND');

    const anonymous = await request(app).get('/api/events');
    expect(anonymous.status).toBe(401);
  });

  it('does not capture /api/events/search as an event id', async () => {
    const { token } = await registerUser();

    const res = await request(app).get('/api/events/search').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.events)).toBe(true);
  });
});
