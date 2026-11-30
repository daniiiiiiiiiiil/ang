import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/http.js';
import { listTests, getTest, submitTest } from '../services/tests.js';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  res.json({ tests: await listTests(req.user.id, req.query) });
}));

router.get('/diagnostic', asyncHandler(async (req, res) => {
  res.json({ test: await getTest(req.user.id, 'diagnostic-a1') });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  res.json({ test: await getTest(req.user.id, req.params.id) });
}));

router.post(
  '/:id/submit',
  validate(
    z.object({
      answers: z.record(z.any()).default({}),
      durationSec: z.number().int().min(0).max(7200).optional().default(0),
    }),
  ),
  asyncHandler(async (req, res) => {
    res.json(await submitTest(req.user.id, req.params.id, req.body));
  }),
);

export default router;
