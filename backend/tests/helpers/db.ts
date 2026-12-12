import { prisma } from '../../src/infrastructure/prisma/client';

export async function resetDatabase(): Promise<void> {
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}
