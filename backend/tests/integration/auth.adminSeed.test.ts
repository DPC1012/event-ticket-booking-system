import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/infrastructure/prisma/client';
import { seedAdmin } from '../../src/infrastructure/seed/adminSeed';
import { resetDatabase } from '../helpers/db';

const baseInput = {
  name: 'Admin',
  email: 'admin@test.dev',
  password: 'AdminPass123!',
  rounds: 4,
};

describe('seedAdmin', () => {
  beforeEach(resetDatabase);

  it('creates an admin who can log in through the API', async () => {
    await seedAdmin(prisma, baseInput);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: baseInput.email, password: baseInput.password });

    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('ADMIN');
    expect(await prisma.user.count()).toBe(1);
  });

  it('is idempotent and updates the password for an existing admin', async () => {
    await seedAdmin(prisma, baseInput);
    await seedAdmin(prisma, { ...baseInput, password: 'NewAdminPass456!' });

    expect(await prisma.user.count()).toBe(1);

    const oldLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: baseInput.email, password: baseInput.password });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: baseInput.email, password: 'NewAdminPass456!' });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.user.role).toBe('ADMIN');
  });
});
