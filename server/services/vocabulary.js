import { prisma } from '../config/prisma.js';
import { HttpError } from '../utils/http.js';
import { normalizeText, shuffle } from '../utils/helpers.js';
import { calculateSm2, gradeReviewAnswer } from './sm2.js';
import { recordStudy } from './gamification.js';
import { evaluateAchievements } from './achievements.js';

function contextMode(word) {
  const example = word.example || '';
  const regex = new RegExp(`\\b${word.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
  return regex.test(example);
}

function blankContext(example, word) {
  const regex = new RegExp(`\\b${word.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
  return example.replace(regex, '_____');
}

async function distractors(word, count = 3) {
  const rows = await prisma.vocabularyWord.findMany({
    where: { id: { not: word.id }, level: word.level },
    select: { translation: true },
    take: 80,
  });
  return shuffle(rows.map((row) => row.translation)).filter(
    (translation, index, array) =>
      normalizeText(translation) !== normalizeText(word.translation) &&
      array.indexOf(translation) === index,
  ).slice(0, count);
}

export async function getCategories() {
  const categories = await prisma.vocabularyCategory.findMany({
    orderBy: { order: 'asc' },
    include: { _count: { select: { words: true } } },
  });
  return categories.map((category) => ({
    id: category.id,
    slug: category.slug,
    title: category.title,
    titleRu: category.titleRu,
    description: category.description,
    icon: category.icon,
    wordCount: category._count.words,
  }));
}

export async function listWords(userId, { category, level, search, page = 1, limit = 40 }) {
  const where = {};
  if (category) where.category = { slug: category };
  if (level && ['A1', 'A2', 'B1'].includes(level)) where.level = level;
  if (search) {
    where.OR = [
      { word: { contains: search, mode: 'insensitive' } },
      { translation: { contains: search, mode: 'insensitive' } },
    ];
  }
  const take = Math.min(100, Math.max(1, Number(limit) || 40));
  const skip = Math.max(0, (Math.max(1, Number(page) || 1) - 1) * take);
  const [items, total] = await Promise.all([
    prisma.vocabularyWord.findMany({
      where,
      include: {
        category: { select: { slug: true, titleRu: true } },
        users: { where: { userId }, select: { status: true, favorite: true, nextReviewAt: true } },
      },
      orderBy: [{ level: 'asc' }, { word: 'asc' }],
      skip,
      take,
    }),
    prisma.vocabularyWord.count({ where }),
  ]);
  return {
    items: items.map((word) => ({
      ...word,
      userState: word.users[0] || null,
      users: undefined,
    })),
    total,
    page: Math.floor(skip / take) + 1,
    pages: Math.ceil(total / take),
  };
}

export async function addWord(userId, wordId) {
  const word = await prisma.vocabularyWord.findUnique({ where: { id: wordId } });
  if (!word) throw new HttpError(404, 'Слово не найдено');
  return prisma.userVocabulary.upsert({
    where: { userId_wordId: { userId, wordId } },
    create: { userId, wordId, nextReviewAt: new Date() },
    update: {},
    include: { word: true },
  });
}

export async function toggleFavorite(userId, wordId) {
  const existing = await prisma.userVocabulary.findUnique({
    where: { userId_wordId: { userId, wordId } },
  });
  if (!existing) {
    const created = await addWord(userId, wordId);
    return prisma.userVocabulary.update({
      where: { id: created.id },
      data: { favorite: true },
    });
  }
  return prisma.userVocabulary.update({
    where: { id: existing.id },
    data: { favorite: !existing.favorite },
  });
}

export async function addStarterVocabulary(userId, level = 'A1') {
  const words = await prisma.vocabularyWord.findMany({
    where: {
      level,
      users: { none: { userId } },
    },
    orderBy: [{ categoryId: 'asc' }, { word: 'asc' }],
    take: 25,
    select: { id: true },
  });
  if (!words.length) return 0;
  await prisma.userVocabulary.createMany({
    data: words.map((word) => ({ userId, wordId: word.id, nextReviewAt: new Date() })),
    skipDuplicates: true,
  });
  return words.length;
}

export async function getReviewQueue(userId, limit = 20) {
  const now = new Date();
  const rows = await prisma.userVocabulary.findMany({
    where: { userId, nextReviewAt: { lte: now } },
    include: { word: { include: { category: { select: { titleRu: true, slug: true } } } } },
    orderBy: [{ lapses: 'desc' }, { nextReviewAt: 'asc' }],
    take: Math.min(50, Math.max(1, Number(limit) || 20)),
  });

  const items = [];
  for (const row of rows) {
    const word = row.word;
    let mode = row.repetitions % 3 === 2 && contextMode(word) ? 'context' : row.repetitions % 2 === 0 ? 'en-ru' : 'ru-en';
    if (mode === 'en-ru') {
      const wrong = await distractors(word, 3);
      const options = shuffle([word.translation, ...wrong]);
      items.push({
        userWordId: row.id,
        wordId: word.id,
        mode,
        word: word.word,
        ipa: word.ipa,
        pos: word.pos,
        level: word.level,
        category: word.category.titleRu,
        prompt: `Выберите перевод слова «${word.word}»`,
        example: word.example,
        options,
        dueAt: row.nextReviewAt,
        repetitions: row.repetitions,
        lapses: row.lapses,
      });
    } else if (mode === 'context') {
      items.push({
        userWordId: row.id,
        wordId: word.id,
        mode,
        word: word.word,
        ipa: word.ipa,
        pos: word.pos,
        level: word.level,
        category: word.category.titleRu,
        prompt: 'Вставьте пропущенное слово в предложение',
        example: blankContext(word.example, word),
        translation: word.translation,
        options: null,
        dueAt: row.nextReviewAt,
        repetitions: row.repetitions,
        lapses: row.lapses,
      });
    } else {
      items.push({
        userWordId: row.id,
        wordId: word.id,
        mode,
        word: word.word,
        ipa: word.ipa,
        pos: word.pos,
        level: word.level,
        category: word.category.titleRu,
        prompt: `Напишите слово по-английски: «${word.translation}»`,
        example: word.example,
        hint: `${word.word.slice(0, 1)}${'•'.repeat(Math.max(0, word.word.length - 1))}`,
        options: null,
        dueAt: row.nextReviewAt,
        repetitions: row.repetitions,
        lapses: row.lapses,
      });
    }
  }

  const nextDue = await prisma.userVocabulary.findFirst({
    where: { userId, nextReviewAt: { gt: now } },
    orderBy: { nextReviewAt: 'asc' },
    select: { nextReviewAt: true },
  });

  return { items, nextDueAt: nextDue?.nextReviewAt || null };
}

export async function submitReview(userId, { wordId, mode, answer, responseMs = 0 }) {
  const row = await prisma.userVocabulary.findUnique({
    where: { userId_wordId: { userId, wordId } },
    include: { word: true },
  });
  if (!row) throw new HttpError(404, 'Слово не добавлено в ваш словарь');
  if (!['en-ru', 'ru-en', 'context'].includes(mode)) throw new HttpError(422, 'Неизвестный режим карточки');

  const correct = gradeReviewAnswer(mode, row.word, answer);
  const result = calculateSm2({
    correct,
    responseMs: Math.max(0, Math.min(120_000, Number(responseMs) || 0)),
    easeFactor: row.easeFactor,
    intervalDays: row.intervalDays,
    repetitions: row.repetitions,
    lapses: row.lapses,
  });
  const nextReviewAt = new Date(Date.now() + result.intervalDays * 86_400_000);
  const avgResponseMs = row.timesCorrect + row.timesWrong
    ? Math.round((row.avgResponseMs * (row.timesCorrect + row.timesWrong) + Number(responseMs || 0)) / (row.timesCorrect + row.timesWrong + 1))
    : Number(responseMs || 0);

  const [updated] = await prisma.$transaction([
    prisma.userVocabulary.update({
      where: { id: row.id },
      data: {
        status: correct ? result.status : 'LEARNING',
        easeFactor: result.easeFactor,
        intervalDays: result.intervalDays,
        repetitions: result.repetitions,
        lapses: result.lapses,
        nextReviewAt,
        lastReviewedAt: new Date(),
        lastQuality: result.quality,
        timesCorrect: { increment: correct ? 1 : 0 },
        timesWrong: { increment: correct ? 0 : 1 },
        avgResponseMs,
      },
    }),
    prisma.vocabularyReview.create({
      data: {
        userVocabId: row.id,
        userId,
        quality: result.quality,
        correct,
        responseMs: Math.max(0, Math.min(120_000, Number(responseMs) || 0)),
        intervalBefore: row.intervalDays,
        intervalAfter: result.intervalDays,
        easeAfter: result.easeFactor,
      },
    }),
  ]);

  await recordStudy(userId, { minutes: 0, xp: correct ? 2 : 1, source: 'vocabulary' });
  const achievements = await evaluateAchievements(userId);

  return {
    correct,
    correctAnswer: row.word.word,
    correctTranslation: row.word.translation,
    explanation: row.word.example,
    nextReviewAt,
    intervalDays: result.intervalDays,
    quality: result.quality,
    status: updated.status,
    achievements: achievements.newlyUnlocked,
  };
}

export async function getVocabularyStats(userId) {
  const [all, due, known, favorites] = await Promise.all([
    prisma.userVocabulary.count({ where: { userId } }),
    prisma.userVocabulary.count({ where: { userId, nextReviewAt: { lte: new Date() } } }),
    prisma.userVocabulary.count({ where: { userId, status: 'KNOWN' } }),
    prisma.userVocabulary.count({ where: { userId, favorite: true } }),
  ]);
  return { all, due, known, favorites, learning: all - known };
}
