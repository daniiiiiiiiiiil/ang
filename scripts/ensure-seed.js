import { spawnSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
try {
  const courses = await prisma.course.count();
  if (courses === 0) {
    console.log('База пуста — загружаем учебный контент...');
    const result = spawnSync(process.execPath, ['prisma/seed.js'], { stdio: 'inherit' });
    if (result.status !== 0) process.exit(result.status || 1);
  } else {
    console.log(`Контент уже загружен: курсов ${courses}. Seed пропущен.`);
  }
} finally {
  await prisma.$disconnect();
}
