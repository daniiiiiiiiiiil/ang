import { prisma } from '../config/prisma.js';
import { HttpError } from '../utils/http.js';
import { daysBetween, todayKey } from '../utils/helpers.js';
import { recordStudy } from './gamification.js';
import { evaluateAchievements } from './achievements.js';

const WEEKDAY_TO_NUMBER = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
const LEVELS = ['A1', 'A2', 'B1'];

export function weekdayNumber(timeZone = 'Europe/Moscow', date = new Date()) {
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone }).format(date);
  return WEEKDAY_TO_NUMBER[weekday] || 1;
}

export function taskUrl(task) {
  const ref = encodeURIComponent(task.ref || '');
  switch (task.type) {
    case 'grammar':
      return `/pages/lesson.html?slug=${ref}`;
    case 'practice':
      return `/pages/practice.html?id=${ref}`;
    case 'vocabulary':
      return `/pages/vocabulary.html${task.ref ? `?category=${ref}` : ''}`;
    case 'video':
      return `/pages/videos.html?video=${ref}`;
    case 'listening':
      return `/pages/listening.html?id=${ref}`;
    case 'reading':
      return `/pages/reading.html?id=${ref}`;
    case 'speaking':
      return `/pages/speaking.html?id=${ref}`;
    case 'writing':
      return `/pages/writing.html?id=${ref}`;
    case 'test':
      return `/pages/tests.html?id=${ref}`;
    case 'review':
      return '/pages/vocabulary.html?tab=review';
    default:
      return '/pages/course.html';
  }
}

async function getWeek(number) {
  return prisma.week.findFirst({
    where: { number },
    include: {
      module: { include: { level: true } },
      lessons: {
        where: { isPublished: true },
        orderBy: { order: 'asc' },
        include: {
          grammarTopic: { select: { slug: true, title: true, titleRu: true } },
          exercises: { where: { isPublished: true }, select: { id: true, slug: true, title: true } },
        },
      },
      tests: { where: { isPublished: true } },
    },
  });
}

export async function getDashboard(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  });
  if (!user) throw new HttpError(404, 'Пользователь не найден');
  const profile = user.profile;
  const timeZone = profile?.timezone || 'Europe/Moscow';
  const currentWeekNumber = Math.max(1, profile?.currentWeek || 1);
  const week = await getWeek(currentWeekNumber);
  const day = weekdayNumber(timeZone);
  const days = Array.isArray(week?.dailyPlan?.days) ? week.dailyPlan.days : [];
  const todayPlan = days.find((item) => item.day === day) || days[0] || null;

  const [
    totalLessons,
    completedLessons,
    dueWords,
    wordsStudied,
    wordsKnown,
    upcomingTest,
    recentSessions,
    levelStats,
    nextLesson,
  ] = await Promise.all([
    prisma.lesson.count({ where: { isPublished: true } }),
    prisma.lessonProgress.count({ where: { userId, status: 'COMPLETED' } }),
    prisma.userVocabulary.count({ where: { userId, nextReviewAt: { lte: new Date() } } }),
    prisma.userVocabulary.count({ where: { userId } }),
    prisma.userVocabulary.count({ where: { userId, status: 'KNOWN' } }),
    week?.tests?.length
      ? prisma.test.findFirst({
          where: { weekId: week.id, isPublished: true },
          include: {
            attempts: { where: { userId }, orderBy: { completedAt: 'desc' }, take: 1 },
          },
        })
      : null,
    prisma.learningSession.findMany({
      where: { userId, date: { gte: new Date(Date.now() - 7 * 86_400_000) } },
      orderBy: { date: 'asc' },
    }),
    prisma.lesson.groupBy({
      by: ['level'],
      where: { isPublished: true },
      _count: { _all: true },
    }),
    prisma.lesson.findFirst({
      where: {
        isPublished: true,
        week: { number: { gte: currentWeekNumber } },
        progress: { none: { userId, status: 'COMPLETED' } },
      },
      orderBy: [{ week: { number: 'asc' } }, { order: 'asc' }],
      include: { week: { include: { module: { include: { level: true } } } } },
    }),
  ]);

  const completedByLevel = await prisma.lessonProgress.groupBy({
    by: ['lessonId'],
    where: { userId, status: 'COMPLETED' },
  });
  const completedLessonRows = completedByLevel.length
    ? await prisma.lesson.findMany({
        where: { id: { in: completedByLevel.map((row) => row.lessonId) } },
        select: { level: true },
      })
    : [];
  const levelProgress = LEVELS.map((level) => {
    const total = levelStats.find((row) => row.level === level)?._count._all || 0;
    const completed = completedLessonRows.filter((row) => row.level === level).length;
    return { level, total, completed, percent: total ? Math.round((completed / total) * 100) : 0 };
  });

  const weeklyMinutes = recentSessions.reduce((sum, row) => sum + row.minutes, 0);
  const weeklyXp = recentSessions.reduce((sum, row) => sum + row.xp, 0);
  const totalPercent = totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0;
  const monthlyTest = await prisma.test.findFirst({
    where: { type: { in: ['MODULE', 'INTERMEDIATE', 'FINAL'] }, level: profile?.currentLevel || 'A1' },
    orderBy: { createdAt: 'asc' },
    include: { attempts: { where: { userId, passed: true }, take: 1 } },
  });

  const todayTasks = (todayPlan?.tasks || []).map((task) => ({ ...task, url: taskUrl(task) }));
  const continueLesson = nextLesson || week?.lessons?.[0] || null;
  const continueUrl = continueLesson
    ? `/pages/lesson.html?slug=${continueLesson.slug}`
    : '/pages/course.html';

  return {
    user: {
      id: user.id,
      name: user.name,
      xp: user.xp,
      streak: user.streak,
      longestStreak: user.longestStreak,
    },
    profile: {
      currentLevel: profile?.currentLevel || 'A1',
      targetLevel: profile?.targetLevel || 'B1',
      currentWeek: currentWeekNumber,
      daysPerWeek: profile?.daysPerWeek || 5,
      minutesPerDay: profile?.minutesPerDay || 90,
      onboardingCompleted: profile?.onboardingCompleted || false,
      startDate: profile?.startDate,
    },
    dayOfCourse: profile?.startDate ? daysBetween(profile.startDate, new Date()) + 1 : 1,
    week: week
      ? {
          id: week.id,
          number: week.number,
          title: week.title,
          goal: week.goal,
          stage: week.module.title,
          level: week.module.level.code,
        }
      : null,
    today: {
      day,
      label: todayPlan?.label || 'Учебный день',
      minutes: todayPlan?.minutes || 0,
      tasks: todayTasks,
    },
    stats: {
      totalLessons,
      completedLessons,
      totalPercent,
      wordsStudied,
      wordsKnown,
      dueWords,
      weeklyMinutes,
      weeklyXp,
      levelProgress,
    },
    nextTest: upcomingTest
      ? {
          id: upcomingTest.id,
          slug: upcomingTest.slug,
          title: upcomingTest.title,
          passed: Boolean(upcomingTest.attempts?.[0]?.passed),
          bestScore: upcomingTest.attempts?.[0]?.score ?? null,
        }
      : monthlyTest
        ? {
            id: monthlyTest.id,
            slug: monthlyTest.slug,
            title: monthlyTest.title,
            passed: Boolean(monthlyTest.attempts?.[0]),
            bestScore: monthlyTest.attempts?.[0]?.score ?? null,
          }
        : null,
    continueLesson: continueLesson
      ? {
          id: continueLesson.id,
          slug: continueLesson.slug,
          title: continueLesson.title,
          level: continueLesson.level,
          weekNumber: continueLesson.week?.number,
        }
      : null,
    continueUrl,
  };
}

export async function getCourseTree(userId) {
  const course = await prisma.course.findFirst({
    where: { isPublished: true },
    orderBy: { createdAt: 'asc' },
    include: {
      levels: {
        orderBy: { order: 'asc' },
        include: {
          modules: {
            orderBy: { number: 'asc' },
            include: {
              weeks: {
                orderBy: { number: 'asc' },
                include: {
                  lessons: {
                    where: { isPublished: true },
                    orderBy: { order: 'asc' },
                    include: {
                      progress: { where: { userId } },
                    },
                  },
                  tests: {
                    where: { isPublished: true },
                    include: { attempts: { where: { userId }, orderBy: { completedAt: 'desc' } } },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!course) return null;

  return {
    ...course,
    levels: course.levels.map((level) => {
      const weeks = level.modules.flatMap((module) =>
        module.weeks.map((week) => {
          const lessonRows = week.lessons.map((lesson) => ({
            id: lesson.id,
            slug: lesson.slug,
            title: lesson.title,
            subtitle: lesson.subtitle,
            type: lesson.type,
            durationMin: lesson.durationMin,
            xp: lesson.xp,
            progress: lesson.progress[0] || null,
          }));
          const completed = lessonRows.filter((row) => row.progress?.status === 'COMPLETED').length;
          const bestTest = week.tests
            .flatMap((test) => test.attempts)
            .sort((a, b) => b.score - a.score)[0];
          return {
            id: week.id,
            number: week.number,
            title: week.title,
            goal: week.goal,
            lessons: lessonRows,
            tests: week.tests.map((test) => ({
              id: test.id,
              slug: test.slug,
              title: test.title,
              passed: test.attempts.some((attempt) => attempt.passed),
              bestScore: test.attempts[0]?.score ?? null,
            })),
            completed,
            total: lessonRows.length,
            percent: lessonRows.length ? Math.round((completed / lessonRows.length) * 100) : 0,
            bestTest,
            module: { number: module.number, title: module.title, id: module.id },
          };
        }),
      );
      return {
        id: level.id,
        code: level.code,
        title: level.title,
        subtitle: level.subtitle,
        description: level.description,
        targetWeeks: level.targetWeeks,
        weeks,
        modules: level.modules.map((module) => ({
          id: module.id,
          number: module.number,
          title: module.title,
          description: module.description,
          goal: module.goal,
          weekNumbers: module.weeks.map((week) => week.number),
        })),
        completed: weeks.reduce((sum, week) => sum + week.completed, 0),
        total: weeks.reduce((sum, week) => sum + week.total, 0),
      };
    }),
  };
}

export async function completeLesson(userId, { lessonId, progressPercent = 100, timeSpentSec = 0 }) {
  const lesson = await prisma.lesson.findUnique({ where: { id: lessonId } });
  if (!lesson) throw new HttpError(404, 'Урок не найден');
  const existing = await prisma.lessonProgress.findUnique({
    where: { userId_lessonId: { userId, lessonId } },
  });
  const percent = Math.max(0, Math.min(100, Math.round(progressPercent)));
  const status = percent >= 100 ? 'COMPLETED' : 'IN_PROGRESS';
  const firstCompletion = status === 'COMPLETED' && existing?.status !== 'COMPLETED';

  const progress = await prisma.lessonProgress.upsert({
    where: { userId_lessonId: { userId, lessonId } },
    create: {
      userId,
      lessonId,
      status,
      progressPercent: percent,
      timeSpentSec: Math.max(0, Math.round(timeSpentSec)),
      completedAt: status === 'COMPLETED' ? new Date() : null,
    },
    update: {
      status,
      progressPercent: percent,
      timeSpentSec: { increment: Math.max(0, Math.min(7200, Math.round(timeSpentSec))) },
      completedAt: status === 'COMPLETED' ? existing?.completedAt || new Date() : existing?.completedAt,
    },
  });

  let xp = 0;
  let achievements = { newlyUnlocked: [] };
  if (firstCompletion) {
    xp = lesson.xp;
    await recordStudy(userId, {
      minutes: Math.max(1, Math.round((timeSpentSec || lesson.durationMin * 60) / 60)),
      xp,
      source: 'lesson',
    });
    achievements = await evaluateAchievements(userId);
  }
  return { progress, xp, achievements: achievements.newlyUnlocked };
}

export async function activateWeek(userId, weekNumber) {
  const week = await prisma.week.findFirst({ where: { number: weekNumber } });
  if (!week) throw new HttpError(404, 'Неделя не найдена');
  const profile = await prisma.userProfile.update({
    where: { userId },
    data: { currentWeek: weekNumber },
  });
  return profile;
}

export async function logTime(userId, { minutes, source = 'study' }) {
  const safe = Math.max(1, Math.min(15, Math.round(Number(minutes) || 0)));
  return recordStudy(userId, { minutes: safe, xp: 0, source });
}

export function todayString(timeZone) {
  return todayKey(new Date(), timeZone || 'Europe/Moscow');
}
