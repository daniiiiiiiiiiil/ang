import { prisma } from '../config/prisma.js';

export async function listMyWords(userId, { favorite } = {}) {
  const rows = await prisma.userVocabulary.findMany({
    where: { userId, ...(favorite ? { favorite: true } : {}) },
    include: {
      word: { include: { category: { select: { slug: true, titleRu: true } } } },
    },
    orderBy: [{ favorite: 'desc' }, { addedAt: 'desc' }],
    take: 500,
  });
  return rows.map((row) => ({
    ...row.word,
    userState: {
      status: row.status,
      favorite: row.favorite,
      nextReviewAt: row.nextReviewAt,
      repetitions: row.repetitions,
      lapses: row.lapses,
    },
    category: row.word.category,
  }));
}
