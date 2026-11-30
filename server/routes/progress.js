import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/http.js';
import {
  getDashboard,
  getCourseTree,
  completeLesson,
  activateWeek,
  logTime,
} from '../services/progress.js';
import { prisma } from '../config/prisma.js';

const router = Router();
router.use(requireAuth);

router.get('/dashboard', asyncHandler(async (req, res) => {
  res.json(await getDashboard(req.user.id));
}));

router.get('/course', asyncHandler(async (req, res) => {
  res.json({ course: await getCourseTree(req.user.id) });
}));

router.post(
  '/lesson',
  validate(
    z.object({
      lessonId: z.string().min(1),
      progressPercent: z.number().int().min(0).max(100).optional().default(100),
      timeSpentSec: z.number().int().min(0).max(7200).optional().default(0),
    }),
  ),
  asyncHandler(async (req, res) => {
    res.json(await completeLesson(req.user.id, req.body));
  }),
);

router.post(
  '/week',
  validate(z.object({ weekNumber: z.number().int().min(1).max(64) })),
  asyncHandler(async (req, res) => {
    res.json({ profile: await activateWeek(req.user.id, req.body.weekNumber) });
  }),
);

router.post(
  '/time',
  validate(
    z.object({
      minutes: z.number().int().min(1).max(15),
      source: z.string().max(40).optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    res.json({ result: await logTime(req.user.id, req.body) });
  }),
);

router.get('/overview', asyncHandler(async (req, res) => {
  const lessons = await prisma.lesson.count({ where: { isPublished: true } });
  const completed = await prisma.lessonProgress.count({ where: { userId: req.user.id, status: 'COMPLETED' } });
  res.json({ lessons, completed });
}));

export default router;
