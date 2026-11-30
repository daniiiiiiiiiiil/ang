import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '../..');

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function bool(value, fallback = false) {
  if (value === undefined) return fallback;
  return value === 'true' || value === '1';
}

const nodeEnv = process.env.NODE_ENV || 'development';
const sessionSecret = process.env.SESSION_SECRET || '';

if (nodeEnv === 'production' && sessionSecret.length < 32) {
  throw new Error('SESSION_SECRET must be at least 32 characters in production');
}

export const config = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port: Number(process.env.PORT || 3000),
  databaseUrl: required('DATABASE_URL'),
  testDatabaseUrl: process.env.TEST_DATABASE_URL,
  sessionSecret: sessionSecret || 'development-only-secret-change-me-123456789',
  adminEmail: process.env.ADMIN_EMAIL || 'admin@english.local',
  adminPassword: process.env.ADMIN_PASSWORD || 'Admin12345!',
  appUrl: process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`,
  trustProxy: bool(process.env.TRUST_PROXY),
  uploadDir: path.resolve(ROOT_DIR, process.env.UPLOAD_DIR || 'storage/recordings'),
  maxRecordingBytes: Number(process.env.MAX_RECORDING_MB || 15) * 1024 * 1024,
  clientDir: path.join(ROOT_DIR, 'client'),
  sessionMaxAgeMs: 30 * 24 * 60 * 60 * 1000,
};
