import { prisma } from '../config/prisma.js';
import { HttpError } from '../utils/http.js';
import { gradeQuestionSet, sanitizeQuestion } from './grading.js';
import { recordStudy } from './gamification.js';
import { evaluateAchievements } from './achievements.js';

export async function listExercises({ level, topic, skill, type, search, page = 1, limit = 30 }) {
  const where = { isPublished: true };
  if (level) where.level = level;
  if (skill) where.skill = skill;
  if (type) where.type = type;
  if (topic) where.topic = { slug: topic };
  if (search) where.title = { contains: search, mode: 'insensitive' };
  const take = Math.min(60, Math.max(1, Number(limit) || 30));
  const skip = Math.max(0, (Number(page || 1) - 1) * take);
  const [items, total] = await Promise.all([
    prisma.exercise.findMany({
      where,
      include: {
        topic: { select: { slug: true, title: true, titleRu: true } },
        _count: { select: { questions: true } },
      },
      orderBy: [{ level: 'asc' }, { difficulty: 'asc' }, { title: 'asc' }],
      skip,
      take,
    }),
    prisma.exercise.count({ where }),
  ]);
  return { items, total, page: Math.floor(skip / take) + 1, pages: Math.ceil(total / take) };
}

export async function getExercise(userId, idOrSlug) {
  const exercise = await prisma.exercise.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], isPublished: true },
    include: {
      questions: { orderBy: { order: 'asc' } },
      topic: { select: { slug: true, title: true, titleRu: true } },
      attempts: {
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: { id: true, score: true, maxScore: true, createdAt: true },
      },
    },
  });
  if (!exercise) throw new HttpError(404, 'Упражнение не найдено');
  return {
    id: exercise.id,
    slug: exercise.slug,
    title: exercise.title,
    instruction: exercise.instruction,
    level: exercise.level,
    type: exercise.type,
    difficulty: exercise.difficulty,
    xp: exercise.xp,
    skill: exercise.skill,
    topic: exercise.topic,
    attempts: exercise.attempts,
    questions: exercise.questions.map(sanitizeQuestion),
  };
}

export async function submitExercise(userId, idOrSlug, { answers = {}, durationSec = 0, responseTimes = {} }) {
  const exercise = await prisma.exercise.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], isPublished: true },
    include: { questions: { orderBy: { order: 'asc' } }, topic: true },
  });
  if (!exercise) throw new HttpError(404, 'Упражнение не найдено');

  const result = gradeQuestionSet(exercise.questions, answers);
  const percent = result.maxScore ? Math.round((result.score / result.maxScore) * 100) : 0;

  const attempt = await prisma.exerciseAttempt.create({
    data: {
      userId,
      exerciseId: exercise.id,
      score: result.score,
      maxScore: result.maxScore,
      answers,
      durationSec: Math.max(0, Math.min(3600, Math.round(Number(durationSec) || 0))),
    },
  });

  await prisma.questionAttempt.createMany({
    data: exercise.questions.map((question) => {
      const feedback = result.feedback.find((item) => item.questionId === question.id);
      return {
        userId,
        questionId: question.id,
        attemptId: attempt.id,
        correct: Boolean(feedback?.correct),
        answer: { value: answers[question.id] ?? null },
        responseMs: Math.max(0, Math.min(120_000, Number(responseTimes?.[question.id]) || 0)),
      };
    }),
  });

  await recordStudy(userId, {
    minutes: Math.max(1, Math.min(30, Math.round((Number(durationSec) || 300) / 60))),
    xp: percent >= 80 ? exercise.xp : Math.max(3, Math.round(exercise.xp * 0.4)),
    source: 'exercise',
  });
  const achievements = await evaluateAchievements(userId);

  return {
    attempt: {
      id: attempt.id,
      score: result.score,
      maxScore: result.maxScore,
      percent,
      createdAt: attempt.createdAt,
    },
    feedback: result.feedback,
    needsPractice: percent < 60,
    recommendation:
      percent < 60
        ? {
            message: 'Результат ниже 60%. Повторите правило и выполните упражнение ещё раз.',
            topicSlug: exercise.topic?.slug || null,
            topicTitle: exercise.topic?.titleRu || null,
          }
        : null,
    achievements: achievements.newlyUnlocked,
  };
}

export async function getExerciseStats(userId) {
  const attempts = await prisma.exerciseAttempt.findMany({
    where: { userId },
    include: { exercise: { select: { title: true, level: true, skill: true } } },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });
  const totalScore = attempts.reduce((sum, row) => sum + row.score, 0);
  const totalMax = attempts.reduce((sum, row) => sum + row.maxScore, 0);
  return {
    attempts: attempts.length,
    accuracy: totalMax ? Math.round((totalScore / totalMax) * 100) : 0,
    recent: attempts,
  };
}
