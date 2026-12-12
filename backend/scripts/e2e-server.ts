import 'dotenv/config';
import { execSync } from 'node:child_process';
import path from 'node:path';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl) {
  throw new Error(
    'TEST_DATABASE_URL is not set. Start the local database with "docker compose up -d" and configure backend/.env.',
  );
}

process.env.DATABASE_URL = testDatabaseUrl;
process.env.DIRECT_URL = testDatabaseUrl;
process.env.PORT = '3001';
process.env.JWT_SECRET = 'e2e-secret-at-least-32-characters-long';
process.env.BCRYPT_ROUNDS = '4';
process.env.CORS_ORIGIN = 'http://localhost:5173';
process.env.NODE_ENV = 'test';

const DAY_MS = 24 * 60 * 60 * 1000;

async function main(): Promise<void> {
  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: process.env,
    cwd: path.join(__dirname, '..'),
  });

  const { PrismaClient } = await import('@prisma/client');
  const { seedAdmin } = await import('../src/infrastructure/seed/adminSeed');

  const prisma = new PrismaClient();

  try {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    await seedAdmin(prisma, {
      email: 'admin@e2e.test',
      password: 'AdminPass123!',
      name: 'E2E Admin',
      rounds: 4,
    });

    const now = Date.now();

    await prisma.event.createMany({
      data: [
        {
          code: 'E2E-SUMMER-001',
          name: 'E2E Summer Night',
          venue: 'Grand Hall',
          category: 'concert',
          dateTime: new Date(now + 30 * DAY_MS),
          ticketPriceCents: 2550,
          seatsAvailable: 40,
        },
        {
          code: 'E2E-SOLD-002',
          name: 'E2E Sold Out Show',
          venue: 'Grand Hall',
          category: 'theatre',
          dateTime: new Date(now + 40 * DAY_MS),
          ticketPriceCents: 1800,
          seatsAvailable: 0,
        },
        {
          code: 'E2E-PAST-003',
          name: 'E2E Winter Gala',
          venue: 'City Hall',
          category: 'conference',
          dateTime: new Date(now - 10 * DAY_MS),
          ticketPriceCents: 3000,
          seatsAvailable: 20,
        },
      ],
    });
  } finally {
    await prisma.$disconnect();
  }

  await import('../src/server');
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
