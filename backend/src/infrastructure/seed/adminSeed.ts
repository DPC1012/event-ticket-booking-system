import type { PrismaClient } from '@prisma/client';
import { hashPassword } from '../security/password';

export interface SeedAdminInput {
  email: string;
  password: string;
  name: string;
  rounds: number;
}

export async function seedAdmin(client: PrismaClient, input: SeedAdminInput) {
  const email = input.email.trim().toLowerCase();
  const passwordHash = await hashPassword(input.password, input.rounds);

  return client.user.upsert({
    where: { email },
    update: { name: input.name, passwordHash, role: 'ADMIN' },
    create: { name: input.name, email, passwordHash, role: 'ADMIN' },
  });
}
