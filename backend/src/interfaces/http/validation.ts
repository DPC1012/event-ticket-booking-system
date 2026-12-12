import type { ZodType } from 'zod';
import { errors } from '../../domain/errors';

export function parseBody<T>(schema: ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);

  if (!result.success) {
    throw errors.validation('Invalid input', result.error.issues);
  }

  return result.data;
}
