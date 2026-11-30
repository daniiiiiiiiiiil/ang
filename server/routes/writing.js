import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/http.js';
import { listWriting, getWriting, saveWriting, listSubmissions } from '../services/writing.js';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  res.json({ items: await listWriting(req.user.id, req.query) });
}));

router.post(
  '/submissions',
  validate(
    z.object({
      taskId: z.string().min(1),
      content: z.string().max(20000).default(''),
      status: z.enum(['DRAFT', 'SUBMITTED']).default('DRAFT'),
      selfAssessment: z.any().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    res.status(201).json(await saveWriting(req.user.id, req.body));
  }),
);

router.get('/:id', asyncHandler(async (req, res) => {
  res.json({ task: await getWriting(req.user.id, req.params.id) });
}));

router.get('/:id/submissions', asyncHandler(async (req, res) => {
  res.json({ items: await listSubmissions(req.user.id, req.params.id) });
}));

export default router;
