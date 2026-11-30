import { prisma } from '../config/prisma.js';
import { getSkillStats } from './recommendations.js';

function startOfDay(date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function fmtDay(date) {
  return date.toISOString().slice(0, 10);
}

export async function getStatistics(userId) {
  const since = new Date(Date.now() - 90 * 86_400_000);
  const [
    user,
    sessions,
    exerciseAttempts,
    tests,
    words,
    lessons,
    recordings,
    writings,
    videos,
  ] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, include: { profile: true } }),
    prisma.learningSession.findMany({ where: { userId, date: { gte: since } }, orderBy: { date: 'asc' } }),
    prisma.exerciseAttempt.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 200 }),
    prisma.testAttempt.findMany({
      where: { userId },
      include: { test: { select: { title: true, type: true, level: true } } },
      orderBy: { completedAt: 'desc' },
      take: 30,
    }),
    prisma.userVocabulary.findMany({ where: { userId }, include: { word: { select: { level: true } } } }),
    prisma.lessonProgress.findMany({
      where: { userId, status: 'COMPLETED' },
      include: { lesson: { select: { level: true } } },
    }),
    prisma.speakingRecording.count({ where: { userId } }),
    prisma.writingSubmission.count({ where: { userId, status: 'SUBMITTED' } }),
    prisma.videoProgress.count({ where: { userId, completed: true } }),
  ]);

  const totalMinutes = sessions.reduce((sum, row) => sum + row.minutes, 0);
  const totalExercises = exerciseAttempts.length;
  const totalCorrect = exerciseAttempts.reduce((sum, row) => sum + row.score, 0);
  const totalAnswers = exerciseAttempts.reduce((sum, row) => sum + row.maxScore, 0);
  const accuracy = totalAnswers ? Math.round((totalCorrect / totalAnswers) * 100) : 0;

  const dayMap = new Map();
  for (const session of sessions) {
    const key = fmtDay(session.date);
    const current = dayMap.get(key) || { date: key, minutes: 0, xp: 0 };
    current.minutes += session.minutes;
    current.xp += session.xp;
    dayMap.set(key, current);
  }
  const activity = Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));

  const weekly = [];
  for (let i = 7; i >= 0; i -= 1) {
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    end.setDate(end.getDate() - i * 7);
    const start = new Date(end);
    start.setDate(start.getDate() - 6);
    const rows = sessions.filter((row) => row.date >= start && row.date <= end);
    weekly.push({
      label: `${start.getDate()}.${String(start.getMonth() + 1).padStart(2, '0')}`,
      minutes: rows.reduce((sum, row) => sum + row.minutes, 0),
      xp: rows.reduce((sum, row) => sum + row.xp, 0),
    });
  }

  const skills = await getSkillStats(userId);
  const byLevel = ['A1', 'A2', 'B1'].map((level) => {
    const total = lessons.filter((row) => row.lesson.level === level).length;
    const vocab = words.filter((row) => row.word.level === level);
    return {
      level,
      lessons: total,
      words: vocab.length,
      knownWords: vocab.filter((row) => row.status === 'KNOWN').length,
    };
  });

  return {
    overview: {
      xp: user?.xp || 0,
      streak: user?.streak || 0,
      longestStreak: user?.longestStreak || 0,
      currentLevel: user?.profile?.currentLevel || 'A1',
      totalMinutes,
      totalExercises,
      totalAnswers,
      accuracy,
      wordsStudied: words.length,
      wordsKnown: words.filter((row) => row.status === 'KNOWN').length,
      lessonsCompleted: lessons.length,
      testsPassed: tests.filter((row) => row.passed).length,
      recordings,
      writings,
      videos,
    },
    weekly,
    activity,
    skills,
    byLevel,
    tests: tests.map((row) => ({
      id: row.id,
      title: row.test.title,
      type: row.test.type,
      level: row.test.level,
      score: row.score,
      maxScore: row.maxScore,
      percent: row.maxScore ? Math.round((row.score / row.maxScore) * 100) : 0,
      passed: row.passed,
      completedAt: row.completedAt,
    })),
    recentExceptions: exerciseAttempts.slice(0, 10).map((row) => ({
      id: row.id,
      score: row.score,
      maxScore: row.maxScore,
      percent: row.maxScore ? Math.round((row.score / row.maxScore) * 100) : 0,
      createdAt: row.createdAt,
    })),
  };
}

export function calendarRange(days = 90) {
  const result = [];
  const today = startOfDay(new Date());
  for (let i = days - 1; i >= 0; i -= 1) {
    const day = new Date(today);
    day.setDate(day.getDate() - i);
    result.push(fmtDay(day));
  }
  return result;
}
