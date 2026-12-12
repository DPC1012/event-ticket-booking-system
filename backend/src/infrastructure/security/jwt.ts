import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../../config/env';
import { errors } from '../../domain/errors';
import type { Role } from '@prisma/client';

export interface TokenPayload {
  sub: string;
  role: Role;
}

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  });
}

export function verifyToken(token: string): TokenPayload {
  let decoded: unknown;

  try {
    decoded = jwt.verify(token, env.JWT_SECRET);
  } catch {
    throw errors.unauthorized('Invalid or expired token');
  }

  if (
    typeof decoded !== 'object' ||
    decoded === null ||
    typeof (decoded as { sub?: unknown }).sub !== 'string' ||
    ((decoded as { role?: unknown }).role !== 'USER' &&
      (decoded as { role?: unknown }).role !== 'ADMIN')
  ) {
    throw errors.unauthorized('Invalid or expired token');
  }

  return { sub: (decoded as { sub: string }).sub, role: (decoded as { role: Role }).role };
}
