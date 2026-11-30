import { prisma } from '../config/prisma.js';
import { HttpError } from '../utils/http.js';
import { recordStudy } from './gamification.js';
import { evaluateAchievements } from './achievements.js';

export function countWords(text) {
  return (String(text || '').trim().match(/[A-Za-zА-Яа-яЁё0-9'’-]+/g) || []).length;
}

export async function listWriting(userId, { level, category } = {}) {
  const where = {};
  if (level) where.level = level;
  if (category) where.category = category;
  const tasks = await prisma.writingTask.findMany({
    where,
    include: {
      submissions: {
        where: { userId },
        orderBy: { updatedAt: 'desc' },
        take: 1,
        select: { id: true, status: true, wordCount: true, updatedAt: true },
      },
    },
    orderBy: [{ level: 'asc' }, { title: 'asc' }],
  });
  return tasks.map((task) => ({
    ...task,
    latestSubmission: task.submissions[0] || null,
    submissions: undefined,
  }));
}

export async function getWriting(userId, idOrSlug) {
  const task = await prisma.writingTask.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
    include: {
      submissions: {
        where: { userId },
        orderBy: { updatedAt: 'desc' },
      },
    },
  });
  if (!task) throw new HttpError(404, 'Письменное задание не найдено');
  return task;
}

export async function saveWriting(userId, { taskId, content = '', status = 'DRAFT', selfAssessment }) {
  const task = await prisma.writingTask.findFirst({ where: { OR: [{ id: taskId }, { slug: taskId }] } });
  if (!task) throw new HttpError(404, 'Письменное задание не найдено');
  const wordCount = countWords(content);
  if (wordCount > task.maxWords * 2) {
    throw new HttpError(422, `Слишком длинный текст: максимум ${task.maxWords * 2} слов`);
  }
  if (status === 'SUBMITTED' && wordCount < task.minWords) {
    throw new HttpError(422, `Для сдачи нужно минимум ${task.minWords} слов. Сейчас ${wordCount}.`);
  }

  const draft = await prisma.writingSubmission.findFirst({
    where: { userId, taskId: task.id, status: 'DRAFT' },
    orderBy: { updatedAt: 'desc' },
  });

  let submission;
  if (status === 'DRAFT') {
    submission = draft
      ? await prisma.writingSubmission.update({
          where: { id: draft.id },
          data: { content, wordCount, selfAssessment: selfAssessment ?? draft.selfAssessment },
        })
      : await prisma.writingSubmission.create({
          data: { userId, taskId: task.id, content, wordCount, status: 'DRAFT', selfAssessment },
        });
  } else {
    const firstSubmit = await prisma.writingSubmission.count({
      where: { userId, taskId: task.id, status: 'SUBMITTED' },
    });
    submission = draft
      ? await prisma.writingSubmission.update({
          where: { id: draft.id },
          data: {
            content,
            wordCount,
            status: 'SUBMITTED',
            submittedAt: new Date(),
            selfAssessment: selfAssessment ?? draft.selfAssessment,
          },
        })
      : await prisma.writingSubmission.create({
          data: {
            userId,
            taskId: task.id,
            content,
            wordCount,
            status: 'SUBMITTED',
            selfAssessment,
            submittedAt: new Date(),
          },
        });
    if (!firstSubmit) {
      await recordStudy(userId, { minutes: 15, xp: 30, source: 'writing' });
    }
  }
  const achievements = await evaluateAchievements(userId);
  return { submission, achievements: achievements.newlyUnlocked };
}

export async function listSubmissions(userId, taskId) {
  return prisma.writingSubmission.findMany({
    where: { userId, task: { OR: [{ id: taskId }, { slug: taskId }] } },
    orderBy: { updatedAt: 'desc' },
  });
}
