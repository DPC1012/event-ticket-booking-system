import type { NextFunction, Request, Response } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';
import type { Role } from '@prisma/client';
import { errors } from '../../../domain/errors';
import { verifyToken } from '../../../infrastructure/security/jwt';

export interface AuthRequest<P extends ParamsDictionary = ParamsDictionary> extends Request<P> {
  user?: { id: string; role: Role };
}

export function requireAuth(req: AuthRequest, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    next(errors.unauthorized());
    return;
  }

  const token = header.slice('Bearer '.length).trim();

  if (!token) {
    next(errors.unauthorized());
    return;
  }

  try {
    const payload = verifyToken(token);
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch (error) {
    next(error);
  }
}

export function requireAdmin(req: AuthRequest, _res: Response, next: NextFunction): void {
  if (req.user?.role !== 'ADMIN') {
    next(errors.forbidden('Admin access required'));
    return;
  }

  next();
}
