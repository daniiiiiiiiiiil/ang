import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/http.js';
import { listExercises, getExercise, submitExercise, getExerciseStats } from '../services/exercises.js';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';

const submitSchema = z.object({
  answers: z.record(z.any()).default({}),
  durationSec: z.number().int().min(0).max(3600).optional().default(0),
  responseTimes: z.record(z.number().int().min(0).max(120000)).optional().default({}),
});

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  res.json(await listExercises(req.query));
}));

router.get('/stats', asyncHandler(async (req, res) => {
  res.json(await getExerciseStats(req.user.id));
}));

router.get('/:id', asyncHandler(async (req, res) => {
  res.json({ exercise: await getExercise(req.user.id, req.params.id) });
}));

router.post('/:id/submit', validate(submitSchema), asyncHandler(async (req, res) => {
  res.json(await submitExercise(req.user.id, req.params.id, req.body));
}));

export default router;
