import { prisma } from '../config/prisma.js';

async function metricsFor(userId) {
  const [
    user,
    lessonsCompleted,
    wordsKnown,
    wordsStudied,
    testsPassed,
    exerciseAttempts,
    writingSubmitted,
    speakingRecordings,
    listeningAttempts,
    readingAttempts,
    videosCompleted,
  ] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, include: { profile: true } }),
    prisma.lessonProgress.count({ where: { userId, status: 'COMPLETED' } }),
    prisma.userVocabulary.count({ where: { userId, status: 'KNOWN' } }),
    prisma.userVocabulary.count({ where: { userId } }),
    prisma.testAttempt.count({ where: { userId, passed: true } }),
    prisma.exerciseAttempt.count({ where: { userId } }),
    prisma.writingSubmission.count({ where: { userId, status: 'SUBMITTED' } }),
    prisma.speakingRecording.count({ where: { userId } }),
    prisma.listeningAttempt.count({ where: { userId } }),
    prisma.readingAttempt.count({ where: { userId } }),
    prisma.videoProgress.count({ where: { userId, completed: true } }),
  ]);
  return {
    user,
    lessonsCompleted,
    wordsKnown,
    wordsStudied,
    testsPassed,
    exerciseAttempts,
    writingSubmitted,
    speakingRecordings,
    listeningAttempts,
    readingAttempts,
    videosCompleted,
  };
}

function criterionMet(criterion, metrics) {
  if (!criterion || typeof criterion !== 'object') return false;
  const { type, gte = 0, value } = criterion;
  const map = {
    lessons_completed: metrics.lessonsCompleted,
    words_known: metrics.wordsKnown,
    words_studied: metrics.wordsStudied,
    tests_passed: metrics.testsPassed,
    exercises_completed: metrics.exerciseAttempts,
    writing_submitted: metrics.writingSubmitted,
    speaking_recordings: metrics.speakingRecordings,
    listening_completed: metrics.listeningAttempts,
    reading_completed: metrics.readingAttempts,
    videos_completed: metrics.videosCompleted,
    xp: metrics.user?.xp || 0,
    streak: metrics.user?.streak || 0,
  };
  if (type === 'level') {
    return ['A1', 'A2', 'B1'].indexOf(metrics.user?.profile?.currentLevel) >= ['A1', 'A2', 'B1'].indexOf(value);
  }
  return (map[type] || 0) >= gte;
}

export async function evaluateAchievements(userId) {
  const [achievements, unlocked, metrics] = await Promise.all([
    prisma.achievement.findMany({ orderBy: { order: 'asc' } }),
    prisma.userAchievement.findMany({ where: { userId }, select: { achievementId: true } }),
    metricsFor(userId),
  ]);
  const unlockedSet = new Set(unlocked.map((item) => item.achievementId));
  const newlyUnlocked = [];
  let xpReward = 0;

  for (const achievement of achievements) {
    if (unlockedSet.has(achievement.id)) continue;
    if (criterionMet(achievement.criterion, metrics)) {
      try {
        await prisma.userAchievement.create({
          data: { userId, achievementId: achievement.id },
        });
        newlyUnlocked.push(achievement);
        xpReward += achievement.xpReward;
      } catch {
        // Another request already unlocked it; unique constraint is the guard.
      }
    }
  }

  if (xpReward > 0) {
    await prisma.user.update({ where: { id: userId }, data: { xp: { increment: xpReward } } });
  }
  return { newlyUnlocked, xpReward };
}
