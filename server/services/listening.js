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

export async function listListening(userId, { level, category } = {}) {
  const where = {};
  if (level) where.level = level;
  if (category) where.category = category;
  const items = await prisma.listeningMaterial.findMany({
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
    transcript: undefined,
    vocabulary: item.vocabulary,
    questionCount: Array.isArray(item.questions) ? item.questions.length : 0,
    questions: undefined,
    attempts: item.attempts,
    bestScore: item.attempts.length ? Math.max(...item.attempts.map((row) => row.score)) : null,
  }));
}

export async function getListening(userId, idOrSlug) {
  const material = await prisma.listeningMaterial.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
  });
  if (!material) throw new HttpError(404, 'Аудиоматериал не найден');
  const attempts = await prisma.listeningAttempt.findMany({
    where: { userId, materialId: material.id },
    orderBy: { createdAt: 'desc' },
    take: 5,
  });
  return { ...material, questions: publicQuestions(material.questions), attempts };
}

export async function submitListening(userId, idOrSlug, { answers = {}, durationSec = 0 }) {
  const material = await prisma.listeningMaterial.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
  });
  if (!material) throw new HttpError(404, 'Аудиоматериал не найден');
  const questions = Array.isArray(material.questions) ? material.questions : [];
  const result = gradeQuestionSet(questions, answers);
  const attempt = await prisma.listeningAttempt.create({
    data: {
      userId,
      materialId: material.id,
      score: result.score,
      maxScore: result.maxScore,
      answers,
      durationSec: Math.max(0, Math.min(3600, Math.round(durationSec) || 0)),
    },
  });
  await recordStudy(userId, { minutes: Math.max(2, Math.min(20, Math.round((durationSec || 300) / 60))), xp: 20, source: 'listening' });
  const achievements = await evaluateAchievements(userId);
  return {
    attempt: {
      id: attempt.id,
      score: result.score,
      maxScore: result.maxScore,
      percent: result.maxScore ? Math.round((result.score / result.maxScore) * 100) : 0,
    },
    feedback: result.feedback,
    transcript: material.transcript,
    achievements: achievements.newlyUnlocked,
  };
}
