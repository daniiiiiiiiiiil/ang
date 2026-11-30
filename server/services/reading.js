import { prisma } from '../config/prisma.js';
import { HttpError } from '../utils/http.js';
import { gradeQuestionSet } from './grading.js';
import { recordStudy } from './gamification.js';
import { evaluateAchievements } from './achievements.js';

function publicQuestions(questions) {
  return (questions || []).map((question) => ({
    id: question.id,
    type: question.type,
    prompt: question.prompt,
    options: question.options,
    points: question.points || 1,
  }));
}

export async function listReading(userId, { level, category } = {}) {
  const where = {};
  if (level) where.level = level;
  if (category) where.category = category;
  const items = await prisma.readingMaterial.findMany({
    where,
    include: {
      attempts: {
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 3,
        select: { id: true, score: true, maxScore: true, createdAt: true },
      },
    },
    orderBy: [{ level: 'asc' }, { title: 'asc' }],
  });
  return items.map((item) => ({
    ...item,
    text: undefined,
    questions: undefined,
    questionCount: Array.isArray(item.questions) ? item.questions.length : 0,
    attempts: item.attempts,
    bestScore: item.attempts.length ? Math.max(...item.attempts.map((row) => row.score)) : null,
  }));
}

export async function getReading(userId, idOrSlug) {
  const material = await prisma.readingMaterial.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
  });
  if (!material) throw new HttpError(404, 'Текст не найден');
  const attempts = await prisma.readingAttempt.findMany({
    where: { userId, materialId: material.id },
    orderBy: { createdAt: 'desc' },
    take: 5,
  });
  return { ...material, questions: publicQuestions(material.questions), attempts };
}

export async function submitReading(userId, idOrSlug, { answers = {} }) {
  const material = await prisma.readingMaterial.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
  });
  if (!material) throw new HttpError(404, 'Текст не найден');
  const questions = Array.isArray(material.questions) ? material.questions : [];
  const result = gradeQuestionSet(questions, answers);
  const attempt = await prisma.readingAttempt.create({
    data: {
      userId,
      materialId: material.id,
      score: result.score,
      maxScore: result.maxScore,
      answers,
    },
  });
  await recordStudy(userId, { minutes: 10, xp: 20, source: 'reading' });
  const achievements = await evaluateAchievements(userId);
  return {
    attempt: {
      id: attempt.id,
      score: result.score,
      maxScore: result.maxScore,
      percent: result.maxScore ? Math.round((result.score / result.maxScore) * 100) : 0,
    },
    feedback: result.feedback,
    achievements: achievements.newlyUnlocked,
  };
}
