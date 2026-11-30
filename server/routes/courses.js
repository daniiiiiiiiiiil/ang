import { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../utils/http.js';
import { getCourseTree } from '../services/progress.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const course = await getCourseTree(req.user.id);
    res.json({ course });
  }),
);

router.get(
  '/lessons/:id',
  asyncHandler(async (req, res) => {
    const lesson = await prisma.lesson.findFirst({
      where: { OR: [{ id: req.params.id }, { slug: req.params.id }], isPublished: true },
      include: {
        week: { include: { module: { include: { level: true } } } },
        sections: { orderBy: { order: 'asc' } },
        grammarTopic: {
          include: {
            examples: { orderBy: { order: 'asc' } },
            videos: { orderBy: { level: 'asc' } },
            exercises: { where: { isPublished: true }, select: { id: true, slug: true, title: true, type: true, level: true } },
          },
        },
        exercises: {
          where: { isPublished: true },
          select: { id: true, slug: true, title: true, type: true, level: true, skill: true, xp: true, _count: { select: { questions: true } } },
        },
        progress: { where: { userId: req.user.id } },
      },
    });
    if (!lesson) throw new HttpError(404, 'Урок не найден');

    const nextLesson = await prisma.lesson.findFirst({
      where: {
        isPublished: true,
        OR: [
          { week: { number: lesson.week?.number || 0 }, order: { gt: lesson.order } },
          { week: { number: { gt: lesson.week?.number || 0 } } },
        ],
      },
      orderBy: [{ week: { number: 'asc' } }, { order: 'asc' }],
    });

    res.json({
      lesson: {
        ...lesson,
        progress: lesson.progress[0] || null,
        nextLesson: nextLesson ? { id: nextLesson.id, slug: nextLesson.slug, title: nextLesson.title } : null,
      },
    });
  }),
);

export default router;
