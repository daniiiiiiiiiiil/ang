import { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  const [all, mine] = await Promise.all([
    prisma.achievement.findMany({ orderBy: { order: 'asc' } }),
    prisma.userAchievement.findMany({ where: { userId: req.user.id } }),
  ]);
  const unlocked = new Map(mine.map((row) => [row.achievementId, row.unlockedAt]));
  res.json({
    achievements: all.map((achievement) => ({
      ...achievement,
      unlocked: unlocked.has(achievement.id),
      unlockedAt: unlocked.get(achievement.id) || null,
    })),
    unlockedCount: mine.length,
    total: all.length,
  });
}));

export default router;
