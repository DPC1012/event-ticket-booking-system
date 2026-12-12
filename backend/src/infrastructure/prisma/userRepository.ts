import { Prisma } from '@prisma/client';
import { prisma } from './client';
import { errors } from '../../domain/errors';
import type { CreateUserInput, UserRecord, UserRepository } from '../../application/ports';

export class PrismaUserRepository implements UserRepository {
  async findByEmail(email: string): Promise<UserRecord | null> {
    return prisma.user.findUnique({ where: { email } });
  }

  async findById(id: string): Promise<UserRecord | null> {
    return prisma.user.findUnique({ where: { id } });
  }

  async create(input: CreateUserInput): Promise<UserRecord> {
    try {
      return await prisma.user.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash: input.passwordHash,
          role: input.role ?? 'USER',
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw errors.conflict('EMAIL_TAKEN', 'That email is already registered');
      }
      throw error;
    }
  }
}
