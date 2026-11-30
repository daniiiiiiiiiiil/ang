import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/http.js';
import { listReading, getReading, submitReading } from '../services/reading.js';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  res.json({ items: await listReading(req.user.id, req.query) });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  res.json({ material: await getReading(req.user.id, req.params.id) });
}));

router.post(
  '/:id/submit',
  validate(z.object({ answers: z.record(z.any()).default({}) })),
  asyncHandler(async (req, res) => {
    res.json(await submitReading(req.user.id, req.params.id, req.body));
  }),
);

export default router;
