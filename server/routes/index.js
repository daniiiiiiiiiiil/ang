import { Router } from 'express';
import authRoutes from './auth.js';
import courseRoutes from './courses.js';
import grammarRoutes from './grammar.js';
import vocabularyRoutes from './vocabulary.js';
import exerciseRoutes from './exercises.js';
import progressRoutes from './progress.js';
import statisticsRoutes from './statistics.js';
import videoRoutes from './videos.js';
import listeningRoutes from './listening.js';
import readingRoutes from './reading.js';
import speakingRoutes from './speaking.js';
import writingRoutes from './writing.js';
import testRoutes from './tests.js';
import achievementRoutes from './achievements.js';
import adminRoutes from './admin.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/courses', courseRoutes);
router.use('/grammar', grammarRoutes);
router.use('/vocabulary', vocabularyRoutes);
router.use('/exercises', exerciseRoutes);
router.use('/progress', progressRoutes);
router.use('/statistics', statisticsRoutes);
router.use('/videos', videoRoutes);
router.use('/listening', listeningRoutes);
router.use('/reading', readingRoutes);
router.use('/speaking', speakingRoutes);
router.use('/writing', writingRoutes);
router.use('/tests', testRoutes);
router.use('/achievements', achievementRoutes);
router.use('/admin', adminRoutes);

export default router;
