import { prisma } from '../config/prisma.js';
import { HttpError } from '../utils/http.js';
import { recordStudy } from './gamification.js';
import { evaluateAchievements } from './achievements.js';

export async function listVideos(userId, { level, category, search } = {}) {
  const where = {};
  if (level) where.level = level;
  if (category) where.category = category;
  if (search) where.title = { contains: search, mode: 'insensitive' };
  const videos = await prisma.videoMaterial.findMany({
    where,
    include: {
      grammarTopic: { select: { slug: true, titleRu: true } },
      progress: { where: { userId }, select: { watchedSeconds: true, completed: true } },
    },
    orderBy: [{ level: 'asc' }, { title: 'asc' }],
  });
  return videos.map((video) => ({
    ...video,
    progress: video.progress[0] || null,
  }));
}

export async function getVideo(userId, idOrSlug) {
  const video = await prisma.videoMaterial.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
    include: {
      grammarTopic: { select: { slug: true, titleRu: true, level: true } },
      progress: { where: { userId } },
    },
  });
  if (!video) throw new HttpError(404, 'Видео не найдено');
  return { ...video, progress: video.progress[0] || null };
}

export async function saveVideoProgress(userId, idOrSlug, { watchedSeconds = 0, completed = false }) {
  const video = await prisma.videoMaterial.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
  });
  if (!video) throw new HttpError(404, 'Видео не найдено');
  const safeSeconds = Math.max(0, Math.min(video.durationSec ? video.durationSec + 120 : 7200, Number(watchedSeconds) || 0));
  const isComplete = Boolean(completed) || safeSeconds >= (video.durationSec || 1) * 0.9;
  const existing = await prisma.videoProgress.findUnique({
    where: { userId_videoId: { userId, videoId: video.id } },
  });
  const progress = await prisma.videoProgress.upsert({
    where: { userId_videoId: { userId, videoId: video.id } },
    create: { userId, videoId: video.id, watchedSeconds: safeSeconds, completed: isComplete },
    update: {
      watchedSeconds: Math.max(existing?.watchedSeconds || 0, safeSeconds),
      completed: Boolean(existing?.completed) || isComplete,
    },
  });
  let achievements = [];
  if (isComplete && !existing?.completed) {
    await recordStudy(userId, { minutes: 5, xp: 10, source: 'video' });
    achievements = (await evaluateAchievements(userId)).newlyUnlocked;
  }
  return { progress, achievements };
}

export async function getVideoCategories() {
  const rows = await prisma.videoMaterial.groupBy({
    by: ['category'],
    _count: { _all: true },
  });
  return rows.map((row) => ({ category: row.category, count: row._count._all }));
}
