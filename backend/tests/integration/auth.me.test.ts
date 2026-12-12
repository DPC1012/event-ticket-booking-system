import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { app } from '../../src/app';
import { env } from '../../src/config/env';
import { resetDatabase } from '../helpers/db';
import { registerUser } from '../helpers/factories';

describe('GET /api/auth/me', () => {
  beforeEach(resetDatabase);

  it('returns the current user for a valid token', async () => {
    const { token, email } = await registerUser({ name: 'Linus', email: 'linus@test.dev' });

    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ name: 'Linus', email, role: 'USER' });
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('rejects a missing token', async () => {
    const res = await request(app).get('/api/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects a malformed token', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer not-a-token');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects an expired token', async () => {
    const { user } = await registerUser({ email: 'expired@test.dev' });
    const expired = jwt.sign({ sub: user?.id, role: 'USER' }, env.JWT_SECRET, { expiresIn: -10 });

    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${expired}`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});
