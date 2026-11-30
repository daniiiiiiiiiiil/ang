import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/http.js';
import { getStatistics } from '../services/statistics.js';
import { getRecommendations } from '../services/recommendations.js';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  res.json(await getStatistics(req.user.id));
}));

router.get('/recommendations', asyncHandler(async (req, res) => {
  res.json(await getRecommendations(req.user.id));
}));

router.get('/weak-spots', asyncHandler(async (req, res) => {
  res.json(await getRecommendations(req.user.id));
}));

export default router;
