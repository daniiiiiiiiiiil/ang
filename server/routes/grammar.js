import { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../utils/http.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { level } = req.query;
    const topics = await prisma.grammarTopic.findMany({
      where: level ? { level } : {},
      include: {
        _count: { select: { exercises: true, videos: true, examples: true } },
        lesson: { select: { slug: true, durationMin: true } },
      },
      orderBy: [{ level: 'asc' }, { order: 'asc' }],
    });
    res.json({ topics });
  }),
);

router.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const topic = await prisma.grammarTopic.findUnique({
      where: { slug: req.params.slug },
      include: {
        examples: { orderBy: { order: 'asc' } },
        videos: {
          include: { progress: { where: { userId: req.user.id } } },
        },
        exercises: {
          where: { isPublished: true },
          include: { _count: { select: { questions: true } } },
          orderBy: [{ difficulty: 'asc' }, { title: 'asc' }],
        },
        lesson: { include: { progress: { where: { userId: req.user.id } } } },
      },
    });
    if (!topic) throw new HttpError(404, 'Грамматическая тема не найдена');
    res.json({
      topic: {
        ...topic,
        videos: topic.videos.map((video) => ({ ...video, progress: video.progress[0] || null })),
        lesson: topic.lesson
          ? { ...topic.lesson, progress: topic.lesson.progress[0] || null }
          : null,
      },
    });
  }),
);

export default router;
