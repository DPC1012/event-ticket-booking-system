import { env } from '../src/config/env';
import { prisma } from '../src/infrastructure/prisma/client';
import { seedAdmin } from '../src/infrastructure/seed/adminSeed';

async function main(): Promise<void> {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD before running the admin seed.');
  }

  const user = await seedAdmin(prisma, {
    email: env.ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD,
    name: env.ADMIN_NAME,
    rounds: env.BCRYPT_ROUNDS,
  });

  console.log(`Admin ready: ${user.email}`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
