import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/http.js';
import { listListening, getListening, submitListening } from '../services/listening.js';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  res.json({ items: await listListening(req.user.id, req.query) });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  res.json({ material: await getListening(req.user.id, req.params.id) });
}));

router.post(
  '/:id/submit',
  validate(z.object({ answers: z.record(z.any()).default({}), durationSec: z.number().int().min(0).max(3600).optional().default(0) })),
  asyncHandler(async (req, res) => {
    res.json(await submitListening(req.user.id, req.params.id, req.body));
  }),
);

export default router;
