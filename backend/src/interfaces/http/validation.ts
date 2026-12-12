import type { z, ZodTypeAny } from 'zod';
import { errors } from '../../domain/errors';

export function parseBody<S extends ZodTypeAny>(schema: S, body: unknown): z.infer<S> {
  const result = schema.safeParse(body);

  if (!result.success) {
    throw errors.validation('Invalid input', result.error.issues);
  }

  return result.data;
}

export function parseQuery<S extends ZodTypeAny>(schema: S, query: unknown): z.infer<S> {
  const result = schema.safeParse(query);

  if (!result.success) {
    throw errors.validation('Invalid query parameters', result.error.issues);
  }

  return result.data;
}
