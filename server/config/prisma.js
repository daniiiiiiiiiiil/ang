import { PrismaClient } from '@prisma/client';
import { config } from '../config/env.js';

const globalForPrisma = globalThis;

export const prisma =
  globalForPrisma.__englishPrisma ||
  new PrismaClient({
    log: config.isProduction ? ['error'] : ['error', 'warn'],
  });

if (!config.isProduction) globalForPrisma.__englishPrisma = prisma;
