/**
 * Vitest global setup. Runs once before any test file executes.
 *
 * Provides deterministic environment variables for test runs and disables
 * pino's pretty logger to keep test output clean.
 */
process.env.NODE_ENV = 'test';
process.env.PORT = '4099';
process.env.JWT_SECRET = 'test-secret-key-do-not-use-in-production';
process.env.DATABASE_URL =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/forge_hr_test';
process.env.LOG_LEVEL = 'silent';
process.env.ALLOWED_ORIGINS = 'http://localhost:3000';
