import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const videos = JSON.parse(fs.readFileSync(path.join(ROOT, 'prisma', 'content', 'videos.json'), 'utf8'));

async function check(video) {
  const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${video.youtubeId}`)}&format=json`;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) return { ok: false, reason: `HTTP ${response.status}` };
    const data = await response.json();
    return { ok: true, title: data.title, author: data.author_name, embeddable: true };
  } catch (error) {
    return { ok: false, reason: error.message };
  }
}

async function main() {
  let failed = 0;
  for (let index = 0; index < videos.length; index += 1) {
    const video = videos[index];
    const result = await check(video);
    if (!result.ok) {
      failed += 1;
      console.log(`FAIL ${video.slug} ${video.youtubeId}: ${result.reason}`);
    } else {
      console.log(`OK   ${video.slug} — ${result.author}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 120));
  }
  console.log(`\nПроверено ${videos.length}; ошибок: ${failed}.`);
  if (failed) process.exit(1);
}

main();
