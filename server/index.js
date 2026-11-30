import { createApp } from './app.js';
import { config } from './config/env.js';
import { prisma } from './config/prisma.js';

const app = createApp();
const server = app.listen(config.port, () => {
  console.log(`English Platform: ${config.appUrl}`);
  console.log(`Environment: ${config.nodeEnv}`);
});

async function shutdown(signal) {
  console.log(`\n${signal}: shutting down...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
