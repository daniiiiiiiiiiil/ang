import { prisma } from '../config/prisma.js';
import { todayKey } from '../utils/helpers.js';

function addDays(date, days) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export async function recordStudy(userId, { minutes = 0, xp = 0, source = 'study' } = {}) {
  const safeMinutes = Math.max(0, Math.min(240, Math.round(Number(minutes) || 0)));
  const safeXp = Math.max(0, Math.min(500, Math.round(Number(xp) || 0)));
  if (safeMinutes === 0 && safeXp === 0) return null;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  });
  if (!user) return null;
  const timeZone = user.profile?.timezone || 'Europe/Moscow';
  const today = todayKey(new Date(), timeZone);
  const lastDay = user.lastStudyDate ? todayKey(user.lastStudyDate, timeZone) : null;
  const yesterday = todayKey(addDays(new Date(), -1), timeZone);

  let streak = user.streak;
  if (lastDay !== today) {
    streak = lastDay === yesterday ? user.streak + 1 : 1;
  }

  const [updated] = await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: {
        xp: { increment: safeXp },
        streak,
        longestStreak: Math.max(user.longestStreak, streak),
        lastStudyDate: lastDay === today ? user.lastStudyDate : new Date(),
      },
    }),
    prisma.learningSession.create({
      data: { userId, minutes: safeMinutes, xp: safeXp, source },
    }),
  ]);

  return { xp: updated.xp, streak: updated.streak };
}

export async function addXp(userId, amount) {
  if (!amount) return;
  await prisma.user.update({ where: { id: userId }, data: { xp: { increment: amount } } });
}
