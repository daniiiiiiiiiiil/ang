process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ||
  'postgresql://postgres@127.0.0.1:5433/english_platform_test?schema=public';
process.env.SESSION_SECRET = 'test-session-secret-at-least-32-characters-long';
process.env.APP_URL = 'http://127.0.0.1:3000';
