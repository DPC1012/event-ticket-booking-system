import 'dotenv/config';

if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  process.env.DIRECT_URL = process.env.TEST_DATABASE_URL;
} else {
  process.env.DATABASE_URL ??= 'postgresql://postgres:postgres@localhost:5433/incubyte_test';
  process.env.DIRECT_URL ??= process.env.DATABASE_URL;
}

process.env.JWT_SECRET ??= 'test-secret-at-least-32-characters-long';
process.env.BCRYPT_ROUNDS = '4';
