import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/infrastructure/prisma/client';
import { resetDatabase } from '../helpers/db';
import { registerUser } from '../helpers/factories';

describe('POST /api/auth/register', () => {
  beforeEach(resetDatabase);

  it('creates a user and returns a token without the password hash', async () => {
    const { res, email } = await registerUser({ name: 'Ada', email: 'ada@test.dev' });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: 'Ada', email, role: 'USER' });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(typeof res.body.token).toBe('string');
    expect(await prisma.user.count()).toBe(1);
  });

  it('rejects a duplicate email case-insensitively', async () => {
    await registerUser({ email: 'ada@test.dev' });

    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ada 2', email: 'ADA@test.dev', password: 'Password123!' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
    expect(await prisma.user.count()).toBe(1);
  });

  it('rejects invalid input with a validation error and creates nothing', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: '', email: 'not-an-email', password: 'short' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await prisma.user.count()).toBe(0);
  });
});
