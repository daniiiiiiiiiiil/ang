import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import multer from 'multer';
import { prisma } from '../config/prisma.js';
import { HttpError } from '../utils/http.js';
import { config } from '../config/env.js';
import { recordStudy } from './gamification.js';
import { evaluateAchievements } from './achievements.js';

fs.mkdirSync(config.uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination(req, _file, cb) {
    const dir = path.join(config.uploadDir, req.user.id);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename(_req, file, cb) {
    const ext = file.mimetype.includes('ogg') ? 'ogg' : file.mimetype.includes('mp4') ? 'm4a' : 'webm';
    cb(null, `${Date.now()}-${randomUUID()}.${ext}`);
  },
});

export const recordingUpload = multer({
  storage,
  limits: { fileSize: config.maxRecordingBytes, files: 1 },
  fileFilter(_req, file, cb) {
    if (!file.mimetype.startsWith('audio/')) {
      return cb(new HttpError(422, 'Можно загружать только аудиофайлы'));
    }
    cb(null, true);
  },
});

export async function listSpeaking(userId, { level, category } = {}) {
  const where = {};
  if (level) where.level = level;
  if (category) where.category = category;
  const tasks = await prisma.speakingTask.findMany({
    where,
    include: {
      recordings: {
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { id: true, durationSec: true, createdAt: true },
      },
      _count: { select: { recordings: true } },
    },
    orderBy: [{ level: 'asc' }, { title: 'asc' }],
  });
  return tasks.map((task) => ({
    ...task,
    myRecording: task.recordings[0] || null,
    recordingsCount: task._count.recordings,
    recordings: undefined,
    _count: undefined,
  }));
}

export async function getSpeaking(userId, idOrSlug) {
  const task = await prisma.speakingTask.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
    include: {
      recordings: { where: { userId }, orderBy: { createdAt: 'desc' } },
    },
  });
  if (!task) throw new HttpError(404, 'Разговорная тема не найдена');
  return task;
}

export async function saveRecording(userId, taskId, file, durationSec = 0) {
  const task = await prisma.speakingTask.findFirst({ where: { OR: [{ id: taskId }, { slug: taskId }] } });
  if (!task) {
    if (file?.path) fs.promises.unlink(file.path).catch(() => {});
    throw new HttpError(404, 'Разговорная тема не найдена');
  }
  if (!file) throw new HttpError(422, 'Файл записи не получен');
  const recording = await prisma.speakingRecording.create({
    data: {
      userId,
      taskId: task.id,
      filePath: file.path,
      mimeType: file.mimetype,
      durationSec: Math.max(0, Math.min(1800, Number(durationSec) || 0)),
      sizeBytes: file.size,
    },
  });
  await recordStudy(userId, { minutes: 3, xp: 25, source: 'speaking' });
  const achievements = await evaluateAchievements(userId);
  return { recording, achievements: achievements.newlyUnlocked };
}

export async function getRecording(userId, recordingId) {
  const recording = await prisma.speakingRecording.findUnique({ where: { id: recordingId } });
  if (!recording || recording.userId !== userId) throw new HttpError(404, 'Запись не найдена');
  if (!fs.existsSync(recording.filePath)) throw new HttpError(404, 'Файл записи отсутствует');
  return recording;
}

export async function deleteRecording(userId, recordingId) {
  const recording = await getRecording(userId, recordingId);
  await prisma.speakingRecording.delete({ where: { id: recording.id } });
  fs.promises.unlink(recording.filePath).catch(() => {});
  return { ok: true };
}
