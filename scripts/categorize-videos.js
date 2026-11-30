import fs from 'node:fs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const file = 'prisma/content/videos.json';
const videos = JSON.parse(fs.readFileSync(file, 'utf8'));

function categoryFor(slug) {
  if (!slug) return 'Grammar';
  if (['alphabet-spelling'].includes(slug)) return 'Pronunciation';
  if (['phrasal-verbs', 'linking-words', 'confusing-words'].includes(slug)) return 'Vocabulary';
  if (['questions-negatives', 'wh-questions', 'question-forms', 'question-tags', 'imperatives'].includes(slug)) return 'Speaking';
  return 'Grammar';
}

for (const video of videos) {
  video.category = categoryFor(video.grammarSlug);
}
fs.writeFileSync(file, JSON.stringify(videos, null, 2));

for (const video of videos) {
  await prisma.videoMaterial.updateMany({
    where: { slug: video.slug },
    data: { category: video.category },
  });
}
console.log('Категории видео обновлены:', [...new Set(videos.map((video) => video.category))].join(', '));
await prisma.$disconnect();
