import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE = path.join(ROOT, 'data-sources', 'tatoeba-cache.json');
const VOCAB = path.join(ROOT, 'prisma', 'content', 'vocabulary.generated.json');

const vocabulary = JSON.parse(fs.readFileSync(VOCAB, 'utf8'));
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};
const words = [...new Set(vocabulary.categories.flatMap((category) => category.words.map((word) => word.word.toLowerCase())))];
const missing = words.filter((word) => !cache[word]);
console.log(`Words total=${words.length}, without example=${missing.length}`);

function isGoodEnglish(english, word) {
  if (!english || english.length < 12 || english.length > 125) return false;
  if (/https?:|www\.|@|\|/.test(english)) return false;
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z])${escaped}([^a-z]|$)`, 'i').test(english);
}

async function fetchOne(word) {
  const url = `https://tatoeba.org/en/api_v0/search?from=eng&to=rus&query=${encodeURIComponent(word)}&orphans=no&unapproved=no&sort=relevance`;
  const response = await fetch(url, {
    headers: { 'user-agent': 'EnglishPlatform/1.0 (personal educational project)' },
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  let best = null;
  for (const result of data.results || []) {
    const english = String(result.text || '').trim();
    if (!isGoodEnglish(english, word)) continue;
    for (const group of result.translations || []) {
      for (const translation of group || []) {
        if (translation.lang !== 'rus') continue;
        const russian = String(translation.text || '').trim();
        if (!russian || russian.length < 3 || russian.length > 150) continue;
        const score = english.length + (english.includes('Tom') ? 25 : 0);
        if (!best || score < best.score) {
          best = { en: english, ru: russian, sentenceId: result.id, user: result.user?.username || null, score };
        }
      }
    }
  }
  return best ? { en: best.en, ru: best.ru, sentenceId: best.sentenceId, user: best.user } : null;
}

let done = 0;
let success = 0;
for (const word of missing) {
  try {
    const result = await fetchOne(word);
    cache[word] = result;
    if (result) success += 1;
  } catch (error) {
    console.error(`Failed ${word}: ${error.message}`);
  }
  done += 1;
  if (done % 25 === 0) {
    fs.writeFileSync(CACHE, JSON.stringify(cache));
    console.log(`[${done}/${missing.length}] successes=${success}`);
  }
  await new Promise((resolve) => setTimeout(resolve, 180));
}
fs.writeFileSync(CACHE, JSON.stringify(cache));
console.log(`Finished: ${success} new examples, ${missing.length} attempted.`);
