import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = path.join(ROOT, 'prisma', 'content');
const errors = [];
const warnings = [];

function read(name) {
  const file = path.join(CONTENT, name);
  if (!fs.existsSync(file)) {
    errors.push(`Нет файла ${name}`);
    return null;
  }
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    errors.push(`${name}: невалидный JSON (${error.message})`);
    return null;
  }
}

function unique(values, label) {
  const set = new Set();
  for (const value of values) {
    if (set.has(value)) errors.push(`${label}: дубль ${value}`);
    set.add(value);
  }
  return set.size;
}

function grammarFiles() {
  return fs.readdirSync(CONTENT).filter((file) => /^grammar-(a1|a2|b1)-\d+\.json$/.test(file)).sort();
}

const grammar = grammarFiles().flatMap((file) => read(file) || []);
const vocabulary = read('vocabulary.generated.json');
const videos = read('videos.json');
const listening = read('listening.json');
const reading = read('reading.json');
const speaking = [...(read('speaking-1.json') || []), ...(read('speaking-2.json') || [])];
const writing = read('writing.json');

if (grammar.length < 60) errors.push(`Грамматика: ${grammar.length} тем (нужно 60+)`);
unique(grammar.map((topic) => topic.slug), 'Грамматика');
for (const topic of grammar) {
  if (!topic.slug || !topic.title || !topic.titleRu || !topic.theoryMd) errors.push(`Грамматика: неполная тема ${topic.slug || '?'}`);
  if (!Array.isArray(topic.examples) || topic.examples.length < 4) errors.push(`Грамматика ${topic.slug}: мало примеров`);
  if (!Array.isArray(topic.commonMistakes) || topic.commonMistakes.length < 2) errors.push(`Грамматика ${topic.slug}: мало ошибок`);
}

if (!vocabulary) {
  errors.push('Словарь не найден');
} else {
  const words = vocabulary.categories.flatMap((category) => category.words);
  if (words.length < 1500) errors.push(`Словарь: ${words.length} слов (нужно 1500+)`);
  unique(vocabulary.categories.map((category) => category.slug), 'Категории словаря');
  for (const word of words) {
    if (!word.word || !word.translation || !word.example || !word.exampleRu) errors.push(`Словарь: неполное слово ${word.word || '?'}`);
    if (!['A1', 'A2', 'B1'].includes(word.level)) errors.push(`Словарь ${word.word}: неверный уровень ${word.level}`);
  }
  if (words.filter((word) => word.example.startsWith('The word "')).length > words.length * 0.25) {
    warnings.push('Много сгенерированных метаязыковых примеров (Tatoeba не покрыл часть слов).');
  }
}

if (!videos) {
  errors.push('Видео не найдены');
} else {
  if (videos.length < 60) errors.push(`Видео: ${videos.length} (нужно 60+)`);
  unique(videos.map((video) => video.youtubeId), 'YouTube ID');
  unique(videos.map((video) => video.slug), 'Видео slug');
  for (const video of videos) {
    if (!/^[\w-]{11}$/.test(video.youtubeId || '')) errors.push(`Видео ${video.slug}: неверный YouTube ID`);
    if (!video.sourceUrl?.startsWith('https://www.youtube.com/watch?v=')) errors.push(`Видео ${video.slug}: неверный sourceUrl`);
    if (!video.isVerified) warnings.push(`Видео ${video.slug}: не отмечено как проверенное`);
  }
}

if (!listening || listening.length < 50) errors.push(`Аудирование: ${listening?.length || 0} (нужно 50+)`);
if (listening) {
  for (const item of listening) {
    if (!item.transcript || !item.questions || item.questions.length < 3) errors.push(`Listening ${item.slug}: неполные данные`);
    const audio = path.join(ROOT, 'client', 'assets', 'audio', 'listening', `${item.slug}.mp3`);
    if (!fs.existsSync(audio)) warnings.push(`Listening ${item.slug}: нет mp3`);
  }
}
if (!reading || reading.length < 30) errors.push(`Чтение: ${reading?.length || 0} (нужно 30+)`);
if (!speaking || speaking.length < 100) errors.push(`Говорение: ${speaking?.length || 0} (нужно 100+)`);
if (!writing || writing.length < 20) errors.push(`Письмо: ${writing?.length || 0} (нужно 20+)`);

console.log(`Грамматика: ${grammar.length}`);
console.log(`Словарь: ${vocabulary?.categories?.length || 0} категорий, ${vocabulary?.meta?.total || 0} слов`);
console.log(`Видео: ${videos?.length || 0}`);
console.log(`Аудирование: ${listening?.length || 0}`);
console.log(`Чтение: ${reading?.length || 0}`);
console.log(`Говорение: ${speaking?.length || 0}`);
console.log(`Письмо: ${writing?.length || 0}`);
if (warnings.length) console.log('\nПредупреждения:\n- ' + warnings.join('\n- '));
if (errors.length) {
  console.error('\nОШИБКИ:\n- ' + errors.join('\n- '));
  process.exit(1);
}
console.log('\nКонтент валиден.');
