import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const weeks = await prisma.week.findMany({ orderBy: { number: 'asc' } });
for (const week of weeks) {
  const days = week.dailyPlan.days || [];
  const counts = days.map((day) => day.tasks.length);
  const plannedMinutes = days.reduce((sum, day) => sum + day.minutes, 0);
  const actualMinutes = days.reduce((sum, day) => sum + day.tasks.reduce((inner, task) => inner + (task.minutes || 0), 0), 0);
  console.log(`${week.number}: days=${days.length} tasks=${counts.join(',')} planned=${plannedMinutes} actual=${actualMinutes}`);
}
await prisma.$disconnect();
