import { prisma } from '../config/prisma.js';
import { HttpError } from '../utils/http.js';

const RESOURCES = {
  courses: {
    model: 'course',
    fields: ['id', 'slug', 'title', 'subtitle', 'description', 'isPublished'],
    label: 'Курсы',
  },
  levels: {
    model: 'level',
    fields: ['id', 'courseId', 'code', 'title', 'subtitle', 'description', 'order', 'targetWeeks'],
    label: 'Уровни',
  },
  modules: {
    model: 'module',
    fields: ['id', 'levelId', 'number', 'title', 'description', 'goal'],
    label: 'Модули',
  },
  weeks: {
    model: 'week',
    fields: ['id', 'moduleId', 'number', 'title', 'goal', 'description', 'dailyPlan'],
    label: 'Недели',
  },
  lessons: {
    model: 'lesson',
    fields: ['id', 'weekId', 'grammarTopicId', 'slug', 'title', 'subtitle', 'level', 'type', 'order', 'objectives', 'content', 'durationMin', 'xp', 'isPublished'],
    label: 'Уроки',
  },
  'lesson-sections': {
    model: 'lessonSection',
    fields: ['id', 'lessonId', 'kind', 'title', 'content', 'order'],
    label: 'Секции уроков',
  },
  grammar: {
    model: 'grammarTopic',
    fields: ['id', 'levelId', 'slug', 'title', 'titleRu', 'level', 'order', 'summary', 'theoryMd', 'tables', 'commonMistakes', 'icon'],
    label: 'Грамматика',
  },
  'grammar-examples': {
    model: 'grammarExample',
    fields: ['id', 'topicId', 'en', 'ru', 'note', 'order'],
    label: 'Примеры грамматики',
  },
  'vocabulary-categories': {
    model: 'vocabularyCategory',
    fields: ['id', 'slug', 'title', 'titleRu', 'description', 'icon', 'order'],
    label: 'Категории слов',
  },
  vocabulary: {
    model: 'vocabularyWord',
    fields: ['id', 'categoryId', 'word', 'translation', 'ipa', 'pos', 'level', 'example', 'exampleRu', 'audioUrl', 'collocations', 'notes'],
    label: 'Словарь',
  },
  'word-examples': {
    model: 'wordExample',
    fields: ['id', 'wordId', 'en', 'ru', 'order'],
    label: 'Примеры слов',
  },
  videos: {
    model: 'videoMaterial',
    fields: ['id', 'slug', 'title', 'description', 'youtubeId', 'sourceUrl', 'channel', 'level', 'category', 'durationSec', 'thumbnailUrl', 'objectives', 'keyWords', 'preQuestions', 'postQuestions', 'grammarTopicId', 'isVerified', 'verifiedAt'],
    label: 'Видео',
  },
  listening: {
    model: 'listeningMaterial',
    fields: ['id', 'slug', 'title', 'description', 'source', 'sourceUrl', 'audioUrl', 'level', 'category', 'transcript', 'vocabulary', 'questions', 'durationSec', 'isOriginal'],
    label: 'Аудирование',
  },
  reading: {
    model: 'readingMaterial',
    fields: ['id', 'slug', 'title', 'description', 'level', 'category', 'text', 'wordCount', 'newWords', 'questions', 'summaryTask'],
    label: 'Чтение',
  },
  speaking: {
    model: 'speakingTask',
    fields: ['id', 'slug', 'title', 'description', 'level', 'category', 'questions', 'sampleAnswers', 'usefulPhrases', 'dialogue', 'task', 'minSeconds'],
    label: 'Говорение',
  },
  writing: {
    model: 'writingTask',
    fields: ['id', 'slug', 'title', 'description', 'level', 'category', 'instructions', 'minWords', 'maxWords', 'example', 'usefulPhrases', 'checklist'],
    label: 'Письмо',
  },
  exercises: {
    model: 'exercise',
    fields: ['id', 'slug', 'title', 'instruction', 'level', 'type', 'difficulty', 'xp', 'topicId', 'lessonId', 'skill', 'isPublished'],
    label: 'Упражнения',
  },
  questions: {
    model: 'exerciseQuestion',
    fields: ['id', 'exerciseId', 'order', 'type', 'prompt', 'promptRu', 'options', 'correctAnswer', 'explanation', 'audioUrl', 'pairs', 'points'],
    label: 'Вопросы упражнений',
  },
  tests: {
    model: 'test',
    fields: ['id', 'slug', 'title', 'description', 'type', 'level', 'weekId', 'timeLimitMin', 'passScore', 'isPublished'],
    label: 'Тесты',
  },
  'test-questions': {
    model: 'testQuestion',
    fields: ['id', 'testId', 'order', 'type', 'skill', 'prompt', 'promptRu', 'options', 'correctAnswer', 'explanation', 'topicId', 'points'],
    label: 'Вопросы тестов',
  },
  achievements: {
    model: 'achievement',
    fields: ['id', 'slug', 'title', 'description', 'icon', 'criterion', 'xpReward', 'order'],
    label: 'Достижения',
  },
};

export function resourceList() {
  return Object.entries(RESOURCES).map(([key, value]) => ({ key, label: value.label, fields: value.fields }));
}

function resource(key) {
  const entry = RESOURCES[key];
  if (!entry) throw new HttpError(404, 'Неизвестный тип контента');
  return entry;
}

function pick(data, fields) {
  const result = {};
  for (const field of fields) {
    if (Object.prototype.hasOwnProperty.call(data, field)) result[field] = data[field];
  }
  return result;
}

export async function listResource(key, { page = 1, limit = 50, search = '' } = {}) {
  const entry = resource(key);
  const model = prisma[entry.model];
  const take = Math.min(200, Math.max(1, Number(limit) || 50));
  const skip = Math.max(0, (Math.max(1, Number(page) || 1) - 1) * take);
  const where = search
    ? {
        OR: entry.fields
          .filter((field) => ['title', 'titleRu', 'word', 'slug', 'name', 'email'].includes(field))
          .map((field) => ({ [field]: { contains: search, mode: 'insensitive' } })),
      }
    : {};
  const [items, total] = await Promise.all([
    model.findMany({
      where,
      orderBy: entry.fields.includes('order') ? { order: 'asc' } : { id: 'asc' },
      take,
      skip,
    }),
    model.count({ where }),
  ]);
  return { items, total, page: Math.floor(skip / take) + 1, pages: Math.ceil(total / take), fields: entry.fields };
}

export async function createResource(key, data) {
  const entry = resource(key);
  try {
    return await prisma[entry.model].create({ data: pick(data, entry.fields.filter((field) => field !== 'id')) });
  } catch (error) {
    throw prismaError(error, 'Не удалось создать запись');
  }
}

export async function updateResource(key, id, data) {
  const entry = resource(key);
  try {
    return await prisma[entry.model].update({
      where: { id },
      data: pick(data, entry.fields.filter((field) => field !== 'id')),
    });
  } catch (error) {
    throw prismaError(error, 'Не удалось обновить запись');
  }
}

export async function deleteResource(key, id) {
  const entry = resource(key);
  try {
    return await prisma[entry.model].delete({ where: { id } });
  } catch (error) {
    throw prismaError(error, 'Не удалось удалить запись. Возможно, на неё ссылаются другие данные.');
  }
}

function prismaError(error, fallback) {
  if (error?.code === 'P2002') return new HttpError(409, 'Запись с таким уникальным значением уже существует');
  if (error?.code === 'P2003') return new HttpError(422, 'Связанная запись не найдена');
  if (error?.code === 'P2025') return new HttpError(404, 'Запись не найдена');
  if (error?.code === 'P2011' || error?.code === 'P2012') return new HttpError(422, 'Не заполнено обязательное поле');
  if (error?.code?.startsWith('P2')) return new HttpError(422, error.meta?.cause || 'Некорректные данные');
  return error;
}

export async function exportResource(key) {
  const entry = resource(key);
  return prisma[entry.model].findMany();
}

export async function importResource(key, items) {
  const entry = resource(key);
  if (!Array.isArray(items)) throw new HttpError(422, 'Ожидается массив элементов');
  if (items.length > 1000) throw new HttpError(422, 'Максимум 1000 элементов за один импорт');
  const created = [];
  const updated = [];
  const errors = [];
  for (const item of items) {
    try {
      const data = pick(item, entry.fields);
      if (data.id) {
        const exists = await prisma[entry.model].findUnique({ where: { id: data.id } });
        if (exists) {
          updated.push(await prisma[entry.model].update({ where: { id: data.id }, data: pick(data, entry.fields.filter((field) => field !== 'id')) }));
        } else {
          created.push(await prisma[entry.model].create({ data }));
        }
      } else {
        created.push(await prisma[entry.model].create({ data: pick(data, entry.fields.filter((field) => field !== 'id')) }));
      }
    } catch (error) {
      errors.push({ item: item.slug || item.id || item.title || '?', error: error.message });
    }
  }
  return { created: created.length, updated: updated.length, errors };
}

export async function exportAll() {
  const result = {};
  for (const key of Object.keys(RESOURCES)) result[key] = await exportResource(key);
  return result;
}

export async function adminStats() {
  const [users, words, videos, lessons, exercises, tests, attempts, submissions] = await Promise.all([
    prisma.user.count(),
    prisma.vocabularyWord.count(),
    prisma.videoMaterial.count(),
    prisma.lesson.count(),
    prisma.exercise.count(),
    prisma.test.count(),
    prisma.exerciseAttempt.count(),
    prisma.writingSubmission.count(),
  ]);
  return { users, words, videos, lessons, exercises, tests, attempts, submissions };
}

export async function listUsers({ search = '', page = 1, limit = 50 } = {}) {
  const take = Math.min(100, Math.max(1, Number(limit) || 50));
  const skip = Math.max(0, (Math.max(1, Number(page) || 1) - 1) * take);
  const where = search
    ? {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ],
      }
    : {};
  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        xp: true,
        streak: true,
        createdAt: true,
        profile: { select: { currentLevel: true, currentWeek: true, onboardingCompleted: true } },
        _count: { select: { lessonProgress: true, exerciseAttempts: true } },
      },
      orderBy: { createdAt: 'desc' },
      take,
      skip,
    }),
    prisma.user.count({ where }),
  ]);
  return { items, total, page: Math.floor(skip / take) + 1, pages: Math.ceil(total / take) };
}
