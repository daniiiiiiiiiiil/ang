import { prisma } from '../config/prisma.js';
import { HttpError } from '../utils/http.js';
import { gradeQuestionSet, sanitizeQuestion } from './grading.js';
import { recordStudy } from './gamification.js';
import { evaluateAchievements } from './achievements.js';
import { addStarterVocabulary } from './vocabulary.js';

function percent(score, max) {
  return max ? Math.round((score / max) * 100) : 0;
}

function recommendedWeek(scorePercent) {
  if (scorePercent < 30) return 1;
  if (scorePercent < 50) return 1;
  if (scorePercent < 65) return 3;
  if (scorePercent < 80) return 7;
  return 9;
}

export async function listTests(userId, { type, level } = {}) {
  const where = { isPublished: true };
  if (type) where.type = type;
  if (level) where.level = level;
  const tests = await prisma.test.findMany({
    where,
    include: {
      week: { select: { number: true, title: true } },
      _count: { select: { questions: true } },
      attempts: {
        where: { userId },
        orderBy: { completedAt: 'desc' },
        select: { id: true, score: true, maxScore: true, passed: true, completedAt: true, durationSec: true },
      },
    },
    orderBy: [{ type: 'asc' }, { level: 'asc' }, { createdAt: 'asc' }],
  });
  return tests.map((test) => ({
    id: test.id,
    slug: test.slug,
    title: test.title,
    description: test.description,
    type: test.type,
    level: test.level,
    weekNumber: test.week?.number || null,
    weekTitle: test.week?.title || null,
    timeLimitMin: test.timeLimitMin,
    passScore: test.passScore,
    questionCount: test._count.questions,
    attempts: test.attempts,
    bestScore: test.attempts.length ? Math.max(...test.attempts.map((attempt) => attempt.score)) : null,
    passed: test.attempts.some((attempt) => attempt.passed),
  }));
}

export async function getTest(userId, idOrSlug) {
  const test = await prisma.test.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], isPublished: true },
    include: {
      questions: { orderBy: { order: 'asc' } },
      week: { select: { number: true, title: true } },
      attempts: {
        where: { userId },
        orderBy: { completedAt: 'desc' },
        take: 10,
        select: { id: true, score: true, maxScore: true, passed: true, completedAt: true, durationSec: true },
      },
    },
  });
  if (!test) throw new HttpError(404, 'Тест не найден');
  return {
    id: test.id,
    slug: test.slug,
    title: test.title,
    description: test.description,
    type: test.type,
    level: test.level,
    timeLimitMin: test.timeLimitMin,
    passScore: test.passScore,
    weekNumber: test.week?.number || null,
    weekTitle: test.week?.title || null,
    attempts: test.attempts,
    questions: test.questions.map(sanitizeQuestion),
  };
}

export async function submitTest(userId, idOrSlug, { answers = {}, durationSec = 0 }) {
  const test = await prisma.test.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], isPublished: true },
    include: { questions: { orderBy: { order: 'asc' } }, week: true },
  });
  if (!test) throw new HttpError(404, 'Тест не найден');
  if (!test.questions.length) throw new HttpError(422, 'В тесте нет вопросов');

  const result = gradeQuestionSet(test.questions, answers);
  const scorePercent = percent(result.score, result.maxScore);

  // Diagnostic gets its own breakdown and initial study plan.
  let diagnostics = null;
  if (test.type === 'DIAGNOSTIC') {
    const skillBuckets = {};
    const topicBuckets = {};
    for (const item of result.feedback) {
      const question = test.questions.find((row) => row.id === item.questionId);
      const skill = question?.skill || 'GRAMMAR';
      skillBuckets[skill] ||= { skill, correct: 0, total: 0 };
      skillBuckets[skill].total += 1;
      if (item.correct) skillBuckets[skill].correct += 1;
      if (question?.topicId) {
        topicBuckets[question.topicId] ||= { topicId: question.topicId, correct: 0, total: 0 };
        topicBuckets[question.topicId].total += 1;
        if (item.correct) topicBuckets[question.topicId].correct += 1;
      }
    }
    const topics = await prisma.grammarTopic.findMany({
      where: { id: { in: Object.keys(topicBuckets) } },
      select: { id: true, slug: true, title: true, titleRu: true },
    });
    const topicResults = Object.values(topicBuckets)
      .map((bucket) => {
        const topic = topics.find((row) => row.id === bucket.topicId);
        return {
          slug: topic?.slug,
          title: topic?.title,
          titleRu: topic?.titleRu,
          accuracy: Math.round((bucket.correct / bucket.total) * 100),
          total: bucket.total,
        };
      })
      .filter((item) => item.slug)
      .sort((a, b) => a.accuracy - b.accuracy);

    const skills = Object.values(skillBuckets).map((bucket) => ({
      skill: bucket.skill,
      accuracy: Math.round((bucket.correct / bucket.total) * 100),
      total: bucket.total,
    }));
    const startWeek = recommendedWeek(scorePercent);
    diagnostics = { scorePercent, skills, topics: topicResults, startWeek };

    await prisma.userProfile.update({
      where: { userId },
      data: {
        onboardingCompleted: true,
        currentLevel: 'A1',
        currentWeek: startWeek,
        diagnosticScore: result.score,
        diagnosticMax: result.maxScore,
        diagnosticCompletedAt: new Date(),
        weaknesses: { skills, topics: topicResults },
        studyPlan: {
          recommendedWeek: startWeek,
          diagnosticPercent: scorePercent,
          focusAreas: topicResults.slice(0, 5),
          totalWeeks: 32,
          generatedAt: new Date().toISOString(),
        },
      },
    });
    await addStarterVocabulary(userId, 'A1');
  }

  const attempt = await prisma.testAttempt.create({
    data: {
      userId,
      testId: test.id,
      score: result.score,
      maxScore: result.maxScore,
      passed: test.type === 'DIAGNOSTIC' ? false : scorePercent >= test.passScore,
      answers,
      durationSec: Math.max(0, Math.min(7200, Math.round(Number(durationSec) || 0))),
    },
  });

  let nextWeek = null;
  if (scorePercent >= test.passScore) {
    if (test.type === 'WEEKLY' && test.week) {
      nextWeek = Math.min(32, test.week.number + 1);
      const profile = await prisma.userProfile.findUnique({ where: { userId } });
      if (profile && profile.currentWeek === test.week.number) {
        await prisma.userProfile.update({ where: { userId }, data: { currentWeek: nextWeek } });
      }
    }
    if (['INTERMEDIATE', 'FINAL'].includes(test.type)) {
      const targetLevel = test.level === 'A1' ? 'A2' : test.level === 'A2' ? 'B1' : 'B1';
      const profile = await prisma.userProfile.findUnique({ where: { userId } });
      await prisma.userProfile.update({
        where: { userId },
        data: {
          currentLevel: targetLevel,
          ...(test.week && profile
            ? { currentWeek: Math.min(34, Math.max(profile.currentWeek, test.week.number + 1)) }
            : {}),
        },
      });
    }
  }

  const minutes = Math.max(1, Math.round((Number(durationSec) || 600) / 60));
  await recordStudy(userId, {
    minutes: Math.min(60, minutes),
    xp: scorePercent >= test.passScore ? 50 : 15,
    source: 'test',
  });
  const achievements = await evaluateAchievements(userId);

  return {
    attempt: {
      id: attempt.id,
      score: result.score,
      maxScore: result.maxScore,
      percent: scorePercent,
      passed: test.type === 'DIAGNOSTIC' ? false : scorePercent >= test.passScore,
      diagnostic: test.type === 'DIAGNOSTIC',
      passScore: test.passScore,
      durationSec: attempt.durationSec,
    },
    feedback: result.feedback,
    diagnostics,
    nextWeek,
    achievements: achievements.newlyUnlocked,
  };
}
