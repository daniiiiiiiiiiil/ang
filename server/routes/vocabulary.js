import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/http.js';
import { reviewSubmitSchema, wordQuerySchema, customWordSchema } from '../validators/vocabulary.js';
import {
  getCategories,
  listWords,
  addWord,
  toggleFavorite,
  getReviewQueue,
  submitReview,
  getVocabularyStats,
} from '../services/vocabulary.js';
import { listMyWords } from '../services/myVocabulary.js';
import { addCustomWord } from '../services/customVocabulary.js';

const router = Router();
router.use(requireAuth);

router.get('/categories', asyncHandler(async (req, res) => {
  res.json({ categories: await getCategories() });
}));

router.get('/stats', asyncHandler(async (req, res) => {
  res.json(await getVocabularyStats(req.user.id));
}));

router.get('/my', asyncHandler(async (req, res) => {
  res.json({ items: await listMyWords(req.user.id) });
}));

router.get('/favorites', asyncHandler(async (req, res) => {
  res.json({ items: await listMyWords(req.user.id, { favorite: true }) });
}));

router.post('/custom', validate(customWordSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await addCustomWord(req.user.id, req.body));
}));

router.get('/review', asyncHandler(async (req, res) => {
  res.json(await getReviewQueue(req.user.id, req.query.limit));
}));

router.post('/review', validate(reviewSubmitSchema), asyncHandler(async (req, res) => {
  res.json(await submitReview(req.user.id, req.body));
}));

router.get('/', validate(wordQuerySchema, 'query'), asyncHandler(async (req, res) => {
  res.json(await listWords(req.user.id, req.query));
}));

router.post('/:id/add', asyncHandler(async (req, res) => {
  res.status(201).json({ item: await addWord(req.user.id, req.params.id) });
}));

router.post('/:id/favorite', asyncHandler(async (req, res) => {
  res.json({ item: await toggleFavorite(req.user.id, req.params.id) });
}));

export default router;
