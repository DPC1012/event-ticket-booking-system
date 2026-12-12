import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app';
import { resetDatabase } from '../helpers/db';
import { createAdmin, createEvent, futureIso, pastIso, registerUser } from '../helpers/factories';

const day = 86_400_000;

describe('GET /api/events/search', () => {
  let userToken: string;

  beforeEach(async () => {
    await resetDatabase();
    const { token: adminToken } = await createAdmin();
    const { token } = await registerUser();
    userToken = token;

    await createEvent(adminToken, {
      name: 'Summer Night',
      venue: 'Grand Hall',
      category: 'concert',
      dateTime: futureIso(5 * day),
      ticketPrice: 20,
    });
    await createEvent(adminToken, {
      name: 'Winter Gala',
      venue: 'City Hall',
      category: 'comedy',
      dateTime: futureIso(10 * day),
      ticketPrice: 50,
    });
    await createEvent(adminToken, {
      name: 'Summer Comedy',
      venue: 'Basement',
      category: 'comedy',
      dateTime: futureIso(3 * day),
      ticketPrice: 15,
    });
    await createEvent(adminToken, {
      name: 'Summer Past',
      venue: 'Grand Hall',
      category: 'concert',
      dateTime: pastIso(2 * day),
      ticketPrice: 20,
    });
  });

  async function search(query: Record<string, string>) {
    return request(app)
      .get('/api/events/search')
      .query(query)
      .set('Authorization', `Bearer ${userToken}`);
  }

  it('matches names case-insensitively and partially, excluding past events', async () => {
    const res = await search({ name: 'summer' });

    expect(res.status).toBe(200);
    expect(res.body.events.map((event: { name: string }) => event.name)).toEqual([
      'Summer Comedy',
      'Summer Night',
    ]);
  });

  it('matches venues partially', async () => {
    const res = await search({ venue: 'hall' });

    expect(res.body.events.map((event: { name: string }) => event.name)).toEqual([
      'Summer Night',
      'Winter Gala',
    ]);
  });

  it('matches category exactly and case-insensitively', async () => {
    const res = await search({ category: 'COMEDY' });

    expect(res.body.events.map((event: { name: string }) => event.name)).toEqual([
      'Summer Comedy',
      'Winter Gala',
    ]);
  });

  it('filters by an inclusive date range', async () => {
    const res = await search({
      dateFrom: futureIso(4 * day),
      dateTo: futureIso(11 * day),
    });

    expect(res.body.events.map((event: { name: string }) => event.name)).toEqual([
      'Summer Night',
      'Winter Gala',
    ]);
  });

  it('filters by price in major units', async () => {
    const res = await search({ minPrice: '18', maxPrice: '30' });

    expect(res.body.events.map((event: { name: string }) => event.name)).toEqual(['Summer Night']);
  });

  it('intersects combined filters', async () => {
    const res = await search({ name: 'summer', category: 'concert' });

    expect(res.body.events.map((event: { name: string }) => event.name)).toEqual(['Summer Night']);
  });

  it('rejects invalid filters and anonymous callers', async () => {
    const bad = await search({ minPrice: 'not-a-number' });
    expect(bad.status).toBe(400);

    const anonymous = await request(app).get('/api/events/search');
    expect(anonymous.status).toBe(401);
  });
});
