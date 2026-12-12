import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../src/infrastructure/prisma/client';
import { resetDatabase } from '../helpers/db';

async function expectEmpty(): Promise<void> {
  expect(await prisma.user.count()).toBe(0);
  expect(await prisma.event.count()).toBe(0);
  expect(await prisma.booking.count()).toBe(0);
}

describe('database foundation', () => {
  beforeEach(resetDatabase);

  it('connects to the test database and starts empty', async () => {
    await expectEmpty();
  });
});
