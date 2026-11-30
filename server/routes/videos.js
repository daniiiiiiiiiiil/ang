import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/http.js';
import { listVideos, getVideo, saveVideoProgress, getVideoCategories } from '../services/videos.js';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  res.json({ videos: await listVideos(req.user.id, req.query) });
}));

router.get('/categories', asyncHandler(async (req, res) => {
  res.json({ categories: await getVideoCategories() });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  res.json({ video: await getVideo(req.user.id, req.params.id) });
}));

router.post(
  '/:id/progress',
  validate(
    z.object({
      watchedSeconds: z.number().int().min(0).max(7200).optional().default(0),
      completed: z.boolean().optional().default(false),
    }),
  ),
  asyncHandler(async (req, res) => {
    res.json(await saveVideoProgress(req.user.id, req.params.id, req.body));
  }),
);

export default router;
