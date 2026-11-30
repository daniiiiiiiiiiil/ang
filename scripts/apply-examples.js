import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = path.join(ROOT, 'prisma', 'content', 'vocabulary.generated.json');
const DIR = path.join(ROOT, 'prisma', 'content', 'examples');

const vocabulary = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const examples = new Map();
for (const file of fs.readdirSync(DIR).filter((name) => /^part-\d+\.json$/.test(name)).sort()) {
  const items = JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'));
  for (const item of items) {
    examples.set(String(item.word).toLowerCase(), item);
  }
}

let applied = 0;
let missing = 0;
for (const category of vocabulary.categories) {
  for (const word of category.words) {
    const example = examples.get(word.word.toLowerCase());
    if (!example) {
      missing += 1;
      continue;
    }
    word.example = example.example;
    word.exampleRu = example.exampleRu;
    word.notes = 'Пример составлен для учебного плана English Path.';
    applied += 1;
  }
}

vocabulary.meta.examplesUpdatedAt = new Date().toISOString();
vocabulary.meta.exampleCoverage = applied;
fs.writeFileSync(FILE, JSON.stringify(vocabulary, null, 2));
console.log(`Обновлено примеров: ${applied}; без примера: ${missing}.`);
if (missing) process.exitCode = 1;
