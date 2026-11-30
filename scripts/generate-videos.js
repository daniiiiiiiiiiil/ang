import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONTENT = path.join(ROOT, 'prisma', 'content');
const OUTPUT = path.join(CONTENT, 'videos.json');

const CHANNELS = [
  { name: 'BBC Learning English', query: 'BBC Learning English' },
  { name: 'British Council', query: 'British Council LearnEnglish' },
  { name: 'VOA Learning English', query: 'VOA Learning English' },
  { name: 'Oxford Online English', query: 'Oxford Online English' },
  { name: 'English with Lucy', query: 'English with Lucy' },
  { name: 'engVid', query: 'engVid' },
  { name: 'Easy English', query: 'Easy English' },
  { name: "Rachel's English", query: "Rachel's English" },
  { name: 'Speak English With Vanessa', query: 'Speak English With Vanessa' },
];

const ALLOWED = [
  'bbc learning english',
  'british council',
  'voa learning english',
  'oxford online english',
  'english with lucy',
  'engvid',
  'easy english',
  'rachel',
  'speak english with vanessa',
  'learn english with rebecca',
  'shaw english',
];

function readGrammar() {
  const files = fs.readdirSync(CONTENT).filter((file) => /^grammar-(a1|a2|b1)-\d+\.json$/.test(file));
  const topics = [];
  for (const file of files) {
    const items = JSON.parse(fs.readFileSync(path.join(CONTENT, file), 'utf8'));
    topics.push(...items);
  }
  return topics.sort((a, b) => ['A1', 'A2', 'B1'].indexOf(a.level) - ['A1', 'A2', 'B1'].indexOf(b.level) || a.order - b.order);
}

function parseDuration(text) {
  if (!text) return null;
  const parts = String(text).split(':').map(Number);
  if (parts.some(Number.isNaN)) return null;
  return parts.reduce((sum, value) => sum * 60 + value, 0);
}

function collectVideos(node, output) {
  if (!node || typeof node !== 'object') return;
  if (node.videoRenderer?.videoId) output.push(node.videoRenderer);
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) value.forEach((item) => collectVideos(item, output));
    else if (value && typeof value === 'object') collectVideos(value, output);
  }
}

async function search(query) {
  const body = {
    context: {
      client: { clientName: 'WEB', clientVersion: '2.20241126.01.00', hl: 'en', gl: 'US' },
    },
    query,
    params: 'EgIQAQ%3D%3D',
  };
  const response = await fetch(
    'https://www.youtube.com/youtubei/v1/search?key=AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    },
  );
  if (!response.ok) throw new Error(`Search HTTP ${response.status}`);
  const data = await response.json();
  const results = [];
  collectVideos(data, results);
  return results.map((video) => ({
    videoId: video.videoId,
    title: video.title?.runs?.map((run) => run.text).join('') || video.title?.simpleText || '',
    channel: video.ownerText?.runs?.map((run) => run.text).join('') || '',
    durationSec: parseDuration(video.lengthText?.simpleText),
    description:
      video.detailedMetadataSnippets?.[0]?.snippetText?.runs?.map((run) => run.text).join('') || '',
    published: video.publishedTimeText?.simpleText || '',
  }));
}

async function verify(videoId) {
  try {
    const response = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`,
    );
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

function channelAllowed(channel) {
  const normalized = String(channel || '').toLowerCase();
  return ALLOWED.some((allowed) => normalized.includes(allowed));
}

function relevance(title, topic) {
  const normalized = title.toLowerCase();
  const words = `${topic.title} ${topic.titleRu}`
    .toLowerCase()
    .replace(/[^a-zа-яё\s]/gi, ' ')
    .split(/\s+/)
    .filter((word) => word.length >= 3 && !['the', 'and', 'for', 'with', 'vs', 'глагол', 'время', 'тема'].includes(word));
  return words.reduce((score, word) => score + (normalized.includes(word) ? 1 : 0), 0);
}

function toDescription(topic, channel) {
  return `Видеоурок по теме «${topic.titleRu}» (${topic.title}) от канала ${channel}. Сначала прочитайте цель и ключевые слова, посмотрите видео, затем ответьте на вопросы и выполните упражнения на платформе.`;
}

function questionsFor(topic) {
  return {
    objectives: [
      `Понять правило: ${topic.titleRu}.`,
      `Запомнить форму и порядок слов по теме «${topic.title}».`,
      'Научиться узнавать конструкцию в речи и использовать её в своих примерах.',
    ],
    postQuestions: [
      'Объясните правило своими словами по-русски, затем повторите по-английски.',
      'Составьте три собственных предложения с этой конструкцией.',
      'Найдите в видео два примера и запишите их в тетрадь.',
    ],
  };
}

async function findForTopic(topic, used) {
  const queries = [
    `${topic.title} English grammar lesson`,
    `${topic.title} ${topic.titleRu} английский`,
    `${topic.title} British Council`,
    `${topic.title} BBC Learning English`,
  ];
  const candidates = [];
  for (const query of queries) {
    let results = [];
    try {
      results = await search(query);
    } catch (error) {
      console.warn(`Search failed: ${query}: ${error.message}`);
      continue;
    }
    for (const item of results) {
      if (!item.videoId || used.has(item.videoId)) continue;
      if (!channelAllowed(item.channel)) continue;
      if (item.durationSec && (item.durationSec < 45 || item.durationSec > 1800)) continue;
      const score = relevance(item.title, topic);
      if (score < 1) continue;
      candidates.push({ ...item, score, query });
    }
    if (candidates.length >= 4) break;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  candidates.sort((a, b) => b.score - a.score || (a.durationSec || 999) - (b.durationSec || 999));
  for (const candidate of candidates.slice(0, 12)) {
    const meta = await verify(candidate.videoId);
    if (meta) return { ...candidate, meta };
  }
  return null;
}

function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

async function main() {
  const topics = readGrammar();
  console.log(`Grammar topics: ${topics.length}`);
  const used = new Set();
  const videos = [];
  for (const topic of topics) {
    console.log(`[${videos.length + 1}/${topics.length}] ${topic.slug}`);
    const found = await findForTopic(topic, used);
    if (!found) {
      console.warn(`  no verified video for ${topic.slug}`);
      continue;
    }
    used.add(found.videoId);
    const questions = questionsFor(topic);
    videos.push({
      slug: `video-${topic.slug}`,
      title: found.title,
      description: toDescription(topic, found.meta.author_name || found.channel),
      youtubeId: found.videoId,
      sourceUrl: `https://www.youtube.com/watch?v=${found.videoId}`,
      channel: found.meta.author_name || found.channel,
      level: topic.level,
      category: 'Grammar',
      durationSec: found.durationSec,
      thumbnailUrl: `https://i.ytimg.com/vi/${found.videoId}/hqdefault.jpg`,
      objectives: questions.objectives,
      keyWords: [topic.title, topic.titleRu, ...String(topic.summary).split(/[.,;]/).slice(0, 3).map((item) => item.trim()).filter(Boolean)],
      preQuestions: [
        `Что вы уже знаете по теме «${topic.titleRu}»?`,
        'Прочитайте ключевые слова и предположите, о чём будет видео.',
        'Запишите 2–3 вопроса, на которые хотите получить ответ.',
      ],
      postQuestions: questions.postQuestions,
      grammarSlug: topic.slug,
      isVerified: true,
    });
    await new Promise((resolve) => setTimeout(resolve, 120));
  }

  // Extend the library to at least 60 videos with verified lessons from the same
  // trusted channels. These are general English lessons, not tied to a grammar topic.
  const extras = [
    ['English listening practice', 'Listening'],
    ['English speaking practice', 'Speaking'],
    ['English vocabulary lesson', 'Vocabulary'],
    ['English pronunciation lesson', 'Pronunciation'],
    ['English grammar lesson', 'Grammar'],
    ['Everyday English conversation', 'Speaking'],
    ['Learn English through stories', 'Listening'],
    ['English phrasal verbs', 'Vocabulary'],
  ];
  let extraIndex = 0;
  while (videos.length < 60 && extraIndex < extras.length) {
    const [query, category] = extras[extraIndex];
    extraIndex += 1;
    try {
      const results = await search(`${query} BBC Learning English`);
      for (const item of results) {
        if (videos.length >= 60) break;
        if (!item.videoId || used.has(item.videoId) || !channelAllowed(item.channel)) continue;
        if (!item.durationSec || item.durationSec < 60 || item.durationSec > 1800) continue;
        const meta = await verify(item.videoId);
        if (!meta) continue;
        used.add(item.videoId);
        videos.push({
          slug: `video-extra-${slugify(category)}-${videos.length + 1}`,
          title: item.title,
          description: `Дополнительный видеоурок по категории «${category}» от канала ${meta.author_name}.`,
          youtubeId: item.videoId,
          sourceUrl: `https://www.youtube.com/watch?v=${item.videoId}`,
          channel: meta.author_name,
          level: videos.length % 3 === 0 ? 'A1' : videos.length % 3 === 1 ? 'A2' : 'B1',
          category,
          durationSec: item.durationSec,
          thumbnailUrl: `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`,
          objectives: ['Потренировать понимание английской речи.', 'Записать новые слова и выражения.', 'Применить материал в собственной речи.'],
          keyWords: [category, 'English', 'listening'],
          preQuestions: ['Что вы ожидаете услышать?', 'Запишите 3 слова по теме.'],
          postQuestions: ['Перескажите видео в 3–5 предложениях.', 'Выпишите 5 новых слов.', 'Составьте 3 своих предложения.'],
          grammarSlug: null,
          isVerified: true,
        });
      }
    } catch (error) {
      console.warn(`Extra search failed: ${error.message}`);
    }
  }

  fs.writeFileSync(OUTPUT, JSON.stringify(videos, null, 2));
  console.log(`Wrote ${videos.length} videos to ${OUTPUT}`);
  console.log(`Grammar-linked: ${videos.filter((video) => video.grammarSlug).length}`);
  console.log(`Channels: ${[...new Set(videos.map((video) => video.channel))].join(', ')}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
