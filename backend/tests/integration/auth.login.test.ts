import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app';
import { resetDatabase } from '../helpers/db';
import { registerUser } from '../helpers/factories';

describe('POST /api/auth/login', () => {
  beforeEach(resetDatabase);

  it('returns a token and the public user for valid credentials', async () => {
    const { email, password } = await registerUser({ name: 'Grace', email: 'grace@test.dev' });

    const res = await request(app).post('/api/auth/login').send({ email, password });

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ name: 'Grace', email, role: 'USER' });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(typeof res.body.token).toBe('string');
  });

  it('accepts an email with different casing and whitespace', async () => {
    const { email, password } = await registerUser({ email: 'grace@test.dev' });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: `  ${email.toUpperCase()}  `, password });

    expect(res.status).toBe(200);
  });

  it('rejects a wrong password with a generic 401', async () => {
    const { email } = await registerUser({ email: 'grace@test.dev' });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'WrongPassword123!' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(res.body.error.message).toBe('Invalid email or password');
  });

  it('rejects an unknown email with the same generic 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@test.dev', password: 'Password123!' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(res.body.error.message).toBe('Invalid email or password');
  });

  it('rejects malformed input with a validation error', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'nope' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
