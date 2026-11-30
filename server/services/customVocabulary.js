import { prisma } from '../config/prisma.js';
import { HttpError } from '../utils/http.js';
import { normalizeText } from '../utils/helpers.js';

export async function addCustomWord(userId, { word, translation, example, exampleRu }) {
  const cleanWord = String(word || '').trim().slice(0, 80);
  const cleanTranslation = String(translation || '').trim().slice(0, 160);
  if (!cleanWord || !cleanTranslation) throw new HttpError(422, 'Нужны слово и перевод');
  if (!/^[A-Za-z][A-Za-z' -]*$/.test(cleanWord)) throw new HttpError(422, 'Слово должно быть на английском');

  let category = await prisma.vocabularyCategory.findUnique({ where: { slug: 'my-words' } });
  if (!category) {
    category = await prisma.vocabularyCategory.create({
      data: {
        slug: 'my-words',
        title: 'My Words',
        titleRu: 'Мои слова',
        description: 'Слова, добавленные вручную из текстов и других материалов.',
        icon: 'bookmark-plus',
        order: 100,
      },
    });
  }

  const safeExample = String(example || '').trim() || `The word "${cleanWord}" appears in my text.`;
  const safeExampleRu = String(exampleRu || '').trim() || `Слово «${cleanWord}» встретилось в моём тексте.`;

  const vocabulary = await prisma.vocabularyWord.upsert({
    where: { word_categoryId: { word: cleanWord, categoryId: category.id } },
    create: {
      categoryId: category.id,
      word: cleanWord,
      translation: cleanTranslation,
      level: 'A2',
      pos: cleanWord.includes(' ') ? 'phrase' : 'word',
      example: safeExample,
      exampleRu: safeExampleRu,
      notes: `Добавлено вручную пользователем ${new Date().toISOString().slice(0, 10)}.`,
      examples: { create: [{ en: safeExample, ru: safeExampleRu, order: 0 }] },
    },
    update: {
      translation: cleanTranslation,
    },
  });

  const userWord = await prisma.userVocabulary.upsert({
    where: { userId_wordId: { userId, wordId: vocabulary.id } },
    create: { userId, wordId: vocabulary.id, nextReviewAt: new Date() },
    update: {},
  });

  return { word: vocabulary, userWord };
}

export async function lookupWord(word) {
  const clean = normalizeText(word);
  if (!clean) throw new HttpError(422, 'Пустой запрос');
  const items = await prisma.vocabularyWord.findMany({
    where: { word: { equals: clean, mode: 'insensitive' } },
    include: { category: true },
    take: 5,
  });
  return items;
}
