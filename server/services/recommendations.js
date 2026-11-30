import { prisma } from '../config/prisma.js';

const SKILL_LABELS = {
  GRAMMAR: 'Грамматика',
  VOCABULARY: 'Лексика',
  LISTENING: 'Аудирование',
  READING: 'Чтение',
  WRITING: 'Письмо',
  SPEAKING: 'Говорение',
};

export async function getSkillStats(userId) {
  const attempts = await prisma.questionAttempt.findMany({
    where: { userId, createdAt: { gte: new Date(Date.now() - 120 * 86_400_000) } },
    include: {
      question: {
        include: { exercise: { select: { skill: true } } },
      },
    },
  });

  const buckets = {};
  for (const attempt of attempts) {
    const skill = attempt.question?.exercise?.skill || 'GRAMMAR';
    buckets[skill] ||= { skill, label: SKILL_LABELS[skill], correct: 0, total: 0 };
    buckets[skill].total += 1;
    if (attempt.correct) buckets[skill].correct += 1;
  }

  const listening = await prisma.listeningAttempt.findMany({
    where: { userId },
    select: { score: true, maxScore: true },
  });
  if (listening.length) {
    const correct = listening.reduce((sum, row) => sum + row.score, 0);
    const total = listening.reduce((sum, row) => sum + row.maxScore, 0);
    buckets.LISTENING ||= { skill: 'LISTENING', label: SKILL_LABELS.LISTENING, correct: 0, total: 0 };
    buckets.LISTENING.correct += correct;
    buckets.LISTENING.total += total;
  }

  const reading = await prisma.readingAttempt.findMany({
    where: { userId },
    select: { score: true, maxScore: true },
  });
  if (reading.length) {
    const correct = reading.reduce((sum, row) => sum + row.score, 0);
    const total = reading.reduce((sum, row) => sum + row.maxScore, 0);
    buckets.READING ||= { skill: 'READING', label: SKILL_LABELS.READING, correct: 0, total: 0 };
    buckets.READING.correct += correct;
    buckets.READING.total += total;
  }

  return Object.values(buckets).map((bucket) => ({
    ...bucket,
    percent: bucket.total ? Math.round((bucket.correct / bucket.total) * 100) : 0,
  }));
}

export async function getRecommendations(userId) {
  const [attempts, dueWords, skillStats, profile] = await Promise.all([
    prisma.questionAttempt.findMany({
      where: { userId, createdAt: { gte: new Date(Date.now() - 120 * 86_400_000) } },
      include: {
        question: {
          include: {
            exercise: {
              include: { topic: { select: { id: true, slug: true, title: true, titleRu: true } } },
            },
          },
        },
      },
    }),
    prisma.userVocabulary.findMany({
      where: { userId, nextReviewAt: { lte: new Date() } },
      include: { word: true },
      take: 5,
      orderBy: { nextReviewAt: 'asc' },
    }),
    getSkillStats(userId),
    prisma.userProfile.findUnique({ where: { userId } }),
  ]);

  const topicBuckets = {};
  for (const attempt of attempts) {
    const topic = attempt.question?.exercise?.topic;
    if (!topic) continue;
    topicBuckets[topic.slug] ||= {
      topic,
      correct: 0,
      total: 0,
      exerciseId: attempt.question.exercise.id,
      exerciseTitle: attempt.question.exercise.title,
    };
    topicBuckets[topic.slug].total += 1;
    if (attempt.correct) topicBuckets[topic.slug].correct += 1;
  }

  let weakTopics = Object.values(topicBuckets)
    .filter((bucket) => bucket.total >= 2)
    .map((bucket) => ({
      topicSlug: bucket.topic.slug,
      title: bucket.topic.titleRu,
      titleEn: bucket.topic.title,
      accuracy: Math.round((bucket.correct / bucket.total) * 100),
      attempts: bucket.total,
      exerciseId: bucket.exerciseId,
      exerciseTitle: bucket.exerciseTitle,
      priority: Math.max(0, 80 - Math.round((bucket.correct / bucket.total) * 100)),
    }))
    .filter((bucket) => bucket.accuracy < 80)
    .sort((a, b) => b.priority - a.priority || b.attempts - a.attempts)
    .slice(0, 8);

  if (!weakTopics.length && Array.isArray(profile?.weaknesses?.topics)) {
    weakTopics = profile.weaknesses.topics.slice(0, 5).map((topic) => ({
      topicSlug: topic.slug,
      title: topic.titleRu || topic.title,
      titleEn: topic.title,
      accuracy: topic.accuracy ?? 0,
      attempts: topic.total ?? 0,
      exerciseId: null,
      exerciseTitle: null,
      priority: 60,
    }));
  }

  const weakSkills = skillStats
    .filter((skill) => skill.total >= 3 && skill.percent < 70)
    .sort((a, b) => a.percent - b.percent);

  const nextExercise = await prisma.exercise.findFirst({
    where: {
      isPublished: true,
      attempts: { none: { userId } },
      ...(weakTopics[0]?.topicSlug
        ? { topic: { slug: weakTopics[0].topicSlug } }
        : {}),
    },
    orderBy: [{ difficulty: 'asc' }],
    include: { topic: { select: { titleRu: true, slug: true } } },
  });

  return {
    weakTopics,
    weakSkills,
    dueWords: dueWords.map((item) => ({
      id: item.word.id,
      word: item.word.word,
      translation: item.word.translation,
      dueAt: item.nextReviewAt,
      lapses: item.lapses,
    })),
    dueCount: await prisma.userVocabulary.count({ where: { userId, nextReviewAt: { lte: new Date() } } }),
    nextExercise,
    summary:
      weakTopics.length || weakSkills.length
        ? 'Система нашла темы, которым стоит уделить дополнительное время.'
        : 'Пока недостаточно данных для персональных рекомендаций. Выполните несколько упражнений.',
  };
}
