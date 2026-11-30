import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONTENT = path.join(ROOT, 'prisma', 'content');
const SOURCES = path.join(ROOT, 'data-sources');
const require = createRequire(import.meta.url);
const ipaDict = require(path.join(ROOT, 'node_modules/ipa-dict/lib/en_UK.js'));
const CACHE_FILE = path.join(SOURCES, 'tatoeba-cache.json');
const OUTPUT = path.join(CONTENT, 'vocabulary.generated.json');

const SPECIAL_CATEGORIES = new Set([
  'phrasal-verbs',
  'collocations',
  'everyday-expressions',
  'common-phrases',
  'linking-words',
  'confusing-words',
]);

const POS_MAP = {
  NN: 'noun', NNS: 'noun', NNP: 'noun', NNPS: 'noun',
  VB: 'verb', VBD: 'verb', VBG: 'verb', VBN: 'verb', VBP: 'verb', VBZ: 'verb',
  JJ: 'adjective', JJR: 'adjective', JJS: 'adjective',
  RB: 'adverb', RBR: 'adverb', RBS: 'adverb',
  IN: 'preposition', PRP: 'pronoun', PRP$: 'pronoun', DT: 'determiner',
  CD: 'number', MD: 'modal', CC: 'conjunction', UH: 'interjection',
  EX: 'adverb', TO: 'particle', WDT: 'pronoun', WP: 'pronoun', WRB: 'adverb',
};

function parseCsvLine(line) {
  const cells = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === ',' && !quoted) {
      cells.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  cells.push(current);
  return cells;
}

function parseCsv(file) {
  const lines = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
  const header = parseCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const cells = parseCsvLine(line);
    const row = {};
    header.forEach((key, index) => { row[key] = cells[index] ?? ''; });
    return row;
  });
}

function loadTranslations() {
  const file = fs.existsSync(path.join(SOURCES, 'en-ru-merged.json'))
    ? path.join(SOURCES, 'en-ru-merged.json')
    : path.join(SOURCES, 'en-ru.json');
  const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
  const map = new Map();
  for (const row of rows) {
    const key = String(row.en || '').trim().toLowerCase();
    if (!key) continue;
    const translation = String(row.ru || '').split(';').map((part) => part.trim()).filter(Boolean).slice(0, 2).join('; ');
    if (!translation) continue;
    const existing = map.get(key);
    if (!existing || translation.length < existing.translation.length) {
      map.set(key, { translation, transcription: row.tr || null });
    }
  }
  return map;
}

function loadCefr() {
  const posTags = new Map(parseCsv(path.join(SOURCES, 'pos_tags.csv')).map((row) => [row.tag_id, row.tag]));
  const wordById = new Map(parseCsv(path.join(SOURCES, 'words.csv')).map((row) => [row.word_id, row.word]));
  const rows = parseCsv(path.join(SOURCES, 'word_pos.csv'));
  const map = new Map();
  for (const row of rows) {
    const word = wordById.get(row.word_id);
    if (!word) continue;
    const key = String(word).trim().toLowerCase();
    const level = Number(row.level) || 4;
    const tag = posTags.get(row.pos_tag_id) || '';
    const pos = POS_MAP[tag] || 'word';
    const existing = map.get(key);
    if (!existing || level < existing.level) map.set(key, { level, pos });
  }
  return map;
}

function normalizeIpa(value) {
  if (!value) return null;
  const item = Array.isArray(value) ? value[0] : value;
  if (!item) return null;
  return String(item).replace(/^\/|\/$/g, '').trim() || null;
}

function levelToCefr(level, word) {
  if (SPECIAL_CATEGORIES.has(word)) return 'A2';
  if (!level) return 'A2';
  if (level <= 1) return 'A1';
  if (level === 2) return 'A2';
  return 'B1';
}

function fallbackExample(word, translation, pos) {
  return {
    en: `The word "${word}" appears in this lesson.`,
    ru: `Слово «${word}» встречается в этом уроке.`,
  };
}

function isGoodEnglish(english, word) {
  if (!english) return false;
  if (english.length < 12 || english.length > 125) return false;
  if (/https?:|www\.|@|\|/.test(english)) return false;
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z])${escaped}([^a-z]|$)`, 'i').test(english);
}

function isGoodSentence(english, russian, word) {
  if (!isGoodEnglish(english, word)) return false;
  if (!russian) return false;
  if (russian.length < 3 || russian.length > 150) return false;
  return true;
}

async function fetchTatoeba(word, cache) {
  const key = word.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(cache, key)) return cache[key];
  const url = `https://tatoeba.org/en/api_v0/search?from=eng&to=rus&query=${encodeURIComponent(word)}&orphans=no&unapproved=no&sort=relevance`;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { 'user-agent': 'EnglishPlatform/1.0 (personal educational project)' },
        signal: AbortSignal.timeout(8000),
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
            if (!isGoodSentence(english, russian, word)) continue;
            const score = english.length + (english.includes('Tom') ? 25 : 0);
            if (!best || score < best.score) {
              best = {
                en: english,
                ru: russian,
                sentenceId: result.id,
                translationId: translation.id,
                user: result.user?.username || null,
                score,
              };
            }
          }
        }
      }
      const value = best ? { en: best.en, ru: best.ru, sentenceId: best.sentenceId, user: best.user } : null;
      cache[key] = value;
      return value;
    } catch (error) {
      if (attempt === 1) {
        cache[key] = null;
        return null;
      }
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }
  return null;
}

async function runPool(items, concurrency, worker) {
  let index = 0;
  const results = new Array(items.length);
  async function next() {
    while (index < items.length) {
      const current = index;
      index += 1;
      results[current] = await worker(items[current], current);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, next));
  return results;
}

async function main() {
  const wordlists = JSON.parse(fs.readFileSync(path.join(CONTENT, 'wordlists.json'), 'utf8'));
  const translations = loadTranslations();
  const cefr = loadCefr();
  const cache = fs.existsSync(CACHE_FILE) ? JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')) : {};

  const prepared = [];
  const missing = [];
  for (const category of wordlists.categories) {
    for (const raw of category.words) {
      const original = String(raw).trim();
      const key = original.toLowerCase();
      const lookupKey = key.replace(/\s*\/\s*/g, ' / ');
      const translationRow = translations.get(lookupKey) || translations.get(key);
      if (!translationRow) {
        missing.push({ category: category.slug, word: original });
        continue;
      }
      const info = cefr.get(key) || cefr.get(key.split(' / ')[0]) || null;
      const pos = SPECIAL_CATEGORIES.has(category.slug)
        ? 'phrase'
        : info?.pos || (key.includes(' ') ? 'phrase' : 'word');
      let ipa = normalizeIpa(ipaDict.get(key));
      if (!ipa && translationRow.transcription) {
        ipa = String(translationRow.transcription).replace(/^\[\s*|\s*\]$/g, '').trim();
      }
      prepared.push({
        categorySlug: category.slug,
        word: original,
        translation: translationRow.translation,
        ipa,
        pos,
        level: levelToCefr(info?.level, category.slug),
      });
    }
  }

  console.log(`Matched ${prepared.length} entries; missing translations: ${missing.length}`);
  console.log(`Unique words after match: ${new Set(prepared.map((item) => item.word.toLowerCase())).size}`);
  fs.writeFileSync(path.join(SOURCES, 'missing-translations-final.json'), JSON.stringify(missing, null, 2));

  // Tatoeba is fetched once per unique word and cached for reproducible builds.
  const uniqueWords = [...new Set(prepared.map((item) => item.word.toLowerCase()))];
  let done = 0;
  const examples = new Map();
  await runPool(uniqueWords, 12, async (word) => {
    const result = await fetchTatoeba(word, cache);
    examples.set(word, result);
    done += 1;
    if (done % 100 === 0) {
      console.log(`Tatoeba examples: ${done}/${uniqueWords.length}`);
      fs.writeFileSync(CACHE_FILE, JSON.stringify(cache));
    }
  });
  fs.writeFileSync(CACHE_FILE, JSON.stringify(cache));

  const categories = wordlists.categories.map((category) => {
    const words = prepared
      .filter((item) => item.categorySlug === category.slug)
      .map((item) => {
        const example = examples.get(item.word.toLowerCase());
        const fallback = fallbackExample(item.word, item.translation, item.pos);
        return {
          word: item.word,
          translation: item.translation,
          ipa: item.ipa,
          pos: item.pos,
          level: item.level,
          example: example?.en || fallback.en,
          exampleRu: example?.ru || fallback.ru,
          notes: example
            ? `Пример из Tatoeba (CC BY 2.0 FR)${example.user ? `, автор: ${example.user}` : ''}.`
            : 'Пример составлен для учебной платформы.',
          collocations: [],
        };
      });
    return {
      slug: category.slug,
      title: category.title,
      titleRu: category.titleRu,
      description: category.description,
      icon: category.icon,
      words,
    };
  });

  const output = {
    meta: {
      generatedAt: new Date().toISOString(),
      sourceDictionary: 'iuzhakov/English-Russian-vocabulary (MIT) + Tatoeba examples (CC BY 2.0 FR)',
      total: categories.reduce((sum, category) => sum + category.words.length, 0),
      categories: categories.length,
      missingTranslations: missing.length,
    },
    categories,
  };
  fs.writeFileSync(OUTPUT, JSON.stringify(output, null, 2));
  console.log(`Wrote ${OUTPUT}`);
  console.log(`Words: ${output.meta.total}`);
  console.log('Missing translation samples:', missing.slice(0, 40));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
