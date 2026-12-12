import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/infrastructure/prisma/client';
import { hashPassword } from '../../src/infrastructure/security/password';
import { signToken } from '../../src/infrastructure/security/jwt';
import type { User } from '@prisma/client';

let sequence = 0;

export function uniqueEmail(prefix = 'user'): string {
  sequence += 1;
  return `${prefix}.${Date.now()}.${sequence}@test.dev`;
}

export interface RegisterOverrides {
  name?: string;
  email?: string;
  password?: string;
}

export async function registerUser(overrides: RegisterOverrides = {}) {
  const name = overrides.name ?? 'Test User';
  const email = overrides.email ?? uniqueEmail();
  const password = overrides.password ?? 'Password123!';

  const res = await request(app).post('/api/auth/register').send({ name, email, password });

  return {
    res,
    name,
    email,
    password,
    token: res.body?.token as string | undefined,
    user: res.body?.user as User | undefined,
  };
}

export async function createAdmin(
  overrides: { name?: string; email?: string; password?: string } = {},
): Promise<{ user: User; token: string; password: string }> {
  const name = overrides.name ?? 'Admin User';
  const email = overrides.email ?? uniqueEmail('admin');
  const password = overrides.password ?? 'AdminPass123!';
  const passwordHash = await hashPassword(password, 4);

  const user = await prisma.user.create({
    data: { name, email, passwordHash, role: 'ADMIN' },
  });

  const token = signToken({ sub: user.id, role: 'ADMIN' });

  return { user, token, password };
}
