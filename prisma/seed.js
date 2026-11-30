import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';
import { COURSE, LEVELS as levels, MODULES as modules, WEEKS as weeks } from './content/curriculum.js';

const prisma = new PrismaClient();
const CONTENT_DIR = path.resolve('prisma/content');
const LEVEL_ORDER = ['A1', 'A2', 'B1'];

function loadJson(name) {
  const file = path.join(CONTENT_DIR, name);
  if (!fs.existsSync(file)) throw new Error(`Не найден файл контента: ${file}`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function loadGlob(prefix) {
  const files = fs.readdirSync(CONTENT_DIR).filter((file) => file.startsWith(prefix) && file.endsWith('.json')).sort();
  return files.flatMap((file) => JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, file), 'utf8')));
}

function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function uniqueBy(items, keyFn) {
  const seen = new Set();
  return items.filter((item) => {
    const key = keyFn(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function wordsOfSentence(sentence) {
  return String(sentence).trim().split(/\s+/).filter(Boolean);
}

function tokenize(sentence) {
  return String(sentence).replace(/([.,!?;:])/g, ' $1').split(/\s+/).filter(Boolean);
}

function chooseBlankWord(sentence) {
  const stop = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'to', 'of', 'in', 'on', 'at', 'is', 'am', 'are', 'was', 'were', 'be', 'been', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'my', 'your', 'his', 'her', 'its', 'our', 'their', 'this', 'that', 'these', 'those']);
  const candidates = String(sentence)
    .replace(/[.,!?;:"]/g, '')
    .split(/\s+/)
    .filter((word) => /^[A-Za-z'-]+$/.test(word) && word.length >= 3 && !stop.has(word.toLowerCase()));
  if (!candidates.length) return null;
  return candidates.sort((a, b) => b.length - a.length)[0];
}

function blankSentence(sentence, word) {
  return sentence.replace(new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'), '_____');
}

function slugify(value) {
  return String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

async function clearContent() {
  await prisma.userAchievement.deleteMany();
  await prisma.achievement.deleteMany();
  await prisma.testAttempt.deleteMany();
  await prisma.testQuestion.deleteMany();
  await prisma.test.deleteMany();
  await prisma.listeningAttempt.deleteMany();
  await prisma.listeningMaterial.deleteMany();
  await prisma.readingAttempt.deleteMany();
  await prisma.readingMaterial.deleteMany();
  await prisma.videoProgress.deleteMany();
  await prisma.videoMaterial.deleteMany();
  await prisma.speakingRecording.deleteMany();
  await prisma.speakingTask.deleteMany();
  await prisma.writingSubmission.deleteMany();
  await prisma.writingTask.deleteMany();
  await prisma.questionAttempt.deleteMany();
  await prisma.exerciseAttempt.deleteMany();
  await prisma.exerciseQuestion.deleteMany();
  await prisma.exercise.deleteMany();
  await prisma.lessonProgress.deleteMany();
  await prisma.lessonSection.deleteMany();
  await prisma.lesson.deleteMany();
  await prisma.grammarExample.deleteMany();
  await prisma.grammarTopic.deleteMany();
  await prisma.week.deleteMany();
  await prisma.module.deleteMany();
  await prisma.level.deleteMany();
  await prisma.course.deleteMany();
  await prisma.vocabularyReview.deleteMany();
  await prisma.userVocabulary.deleteMany();
  await prisma.wordExample.deleteMany();
  await prisma.vocabularyWord.deleteMany();
  await prisma.vocabularyCategory.deleteMany();
}

function buildQuestionSet(topic) {
  const exercises = [];
  const examples = (topic.examples || []).filter((example) => example.en && example.ru);
  const mistakes = (topic.commonMistakes || []).filter((mistake) => mistake.wrong && mistake.correct);

  if (mistakes.length >= 2) {
    exercises.push({
      kind: 'multiple-choice',
      title: `Выберите правильную форму: ${topic.titleRu}`,
      instruction: 'Выберите грамматически правильный вариант. После ответа вы увидите объяснение.',
      type: 'MULTIPLE_CHOICE',
      questions: mistakes.slice(0, 5).map((mistake, index) => ({
        type: 'MULTIPLE_CHOICE',
        prompt: index === 0 ? 'Выберите правильное предложение.' : 'Выберите правильный вариант.',
        promptRu: `Ошибка: ${mistake.wrong}`,
        options: shuffle([mistake.correct, mistake.wrong]),
        correctAnswer: mistake.correct,
        explanation: mistake.ru || `Правильно: ${mistake.correct}`,
        points: 1,
      })),
    });
  }

  const fillExamples = examples.slice(0, 6);
  const fillQuestions = fillExamples
    .map((example) => {
      const blank = chooseBlankWord(example.en);
      if (!blank) return null;
      return {
        type: 'FILL_BLANKS',
        prompt: `${blankSentence(example.en, blank)}\n(${example.ru})`,
        promptRu: 'Впишите пропущенное слово.',
        options: null,
        correctAnswer: blank,
        explanation: `Правильное слово — «${blank}». Полное предложение: ${example.en}`,
        points: 1,
      };
    })
    .filter(Boolean)
    .slice(0, 5);
  if (fillQuestions.length >= 2) {
    exercises.push({
      kind: 'fill',
      title: `Заполните пропуски: ${topic.titleRu}`,
      instruction: 'Впишите слово, которого не хватает. Регистр и финальная точка не важны.',
      type: 'FILL_BLANKS',
      questions: fillQuestions,
    });
  }

  const orderQuestions = examples
    .filter((example) => wordsOfSentence(example.en).length >= 3)
    .slice(0, 5)
    .map((example) => {
      const tokens = tokenize(example.en);
      let shuffled = shuffle(tokens);
      if (shuffled.join(' ') === tokens.join(' ')) shuffled = [...tokens.slice(1), tokens[0]];
      return {
        type: 'WORD_ORDER',
        prompt: 'Составьте предложение из слов.',
        promptRu: example.ru,
        options: shuffled,
        correctAnswer: tokens,
        explanation: `Правильный порядок: ${example.en}`,
        points: 1,
      };
    });
  if (orderQuestions.length >= 2) {
    exercises.push({
      kind: 'word-order',
      title: `Соберите предложение: ${topic.titleRu}`,
      instruction: 'Нажимайте на слова в правильном порядке. Затем проверьте результат.',
      type: 'WORD_ORDER',
      questions: orderQuestions,
    });
  }

  const translationQuestions = examples
    .filter((example) => wordsOfSentence(example.en).length >= 2)
    .slice(0, 4)
    .map((example) => ({
      type: 'TRANSLATION',
      prompt: `Переведите на английский: «${example.ru}»`,
      promptRu: 'Напишите полное предложение по-английски.',
      options: null,
      correctAnswer: example.en,
      explanation: `Образец: ${example.en}`,
      points: 1,
    }));
  if (translationQuestions.length >= 2) {
    exercises.push({
      kind: 'translation',
      title: `Переведите на английский: ${topic.titleRu}`,
      instruction: 'Напишите предложение целиком. Не забывайте про порядок слов и артикли.',
      type: 'TRANSLATION',
      questions: translationQuestions,
    });
  }

  if (mistakes.length >= 2) {
    exercises.push({
      kind: 'error-correction',
      title: `Исправьте ошибку: ${topic.titleRu}`,
      instruction: 'В каждом предложении есть ошибка. Напишите исправленный вариант целиком.',
      type: 'ERROR_CORRECTION',
      questions: mistakes.slice(0, 5).map((mistake) => ({
        type: 'ERROR_CORRECTION',
        prompt: `Исправьте: «${mistake.wrong}»`,
        promptRu: 'Напишите правильное предложение.',
        options: null,
        correctAnswer: mistake.correct,
        explanation: mistake.ru || `Правильно: ${mistake.correct}`,
        points: 1,
      })),
    });
  }

  return exercises.filter((exercise) => exercise.questions.length >= 2);
}

function buildVocabularyExercise(category, words) {
  if (words.length < 4) return null;
  const selected = words.slice(0, 8);
  const questions = [];
  for (const word of selected.slice(0, 4)) {
    const wrong = shuffle(words.filter((item) => item.id !== word.id)).slice(0, 3).map((item) => item.translation);
    questions.push({
      type: 'MULTIPLE_CHOICE',
      prompt: `Выберите перевод слова «${word.word}».`,
      promptRu: null,
      options: shuffle([word.translation, ...wrong]),
      correctAnswer: word.translation,
      explanation: `${word.word} — ${word.translation}. Пример: ${word.example}`,
      points: 1,
    });
  }
  for (const word of selected.slice(4, 8)) {
    const blank = chooseBlankWord(word.example) || word.word;
    questions.push({
      type: 'FILL_BLANKS',
      prompt: `${blankSentence(word.example, blank)}\n(${word.exampleRu})`,
      promptRu: 'Вставьте пропущенное слово.',
      options: null,
      correctAnswer: blank,
      explanation: `Правильное слово — «${blank}». ${word.word} — ${word.translation}.`,
      points: 1,
    });
  }
  if (questions.length < 2) return null;
  return {
    slug: `vocab-${category.slug}`,
    title: `Лексика: ${category.titleRu}`,
    instruction: 'Проверьте, как вы запомнили слова из этой темы.',
    type: 'MULTIPLE_CHOICE',
    skill: 'VOCABULARY',
    level: selected[0].level,
    questions,
    categoryId: category.id,
  };
}

function pickQuestions(bank, count, filterFn = () => true) {
  return uniqueBy(
    bank.filter(filterFn),
    (question) => `${question.prompt}|${JSON.stringify(question.options)}`,
  ).slice(0, count);
}

async function main() {
  console.log('Загрузка контента...');
  const grammarTopics = loadGlob('grammar-').map((topic) => ({ ...topic, level: topic.level || 'A1' }));
  const vocabulary = loadJson('vocabulary.generated.json');
  const videos = loadJson('videos.json');
  const listening = loadJson('listening.json');
  const reading = loadJson('reading.json');
  const speaking = [...loadJson('speaking-1.json'), ...loadJson('speaking-2.json')];
  const writing = loadJson('writing.json');

  const missing = [];
  if (grammarTopics.length < 60) missing.push(`грамматика: ${grammarTopics.length}/63`);
  if ((vocabulary.meta?.total || 0) < 1500) missing.push(`словарь: ${vocabulary.meta?.total || 0}/1500`);
  if (videos.length < 60) missing.push(`видео: ${videos.length}/60`);
  if (listening.length < 50) missing.push(`аудирование: ${listening.length}/50`);
  if (reading.length < 30) missing.push(`чтение: ${reading.length}/30`);
  if (speaking.length < 100) missing.push(`говорение: ${speaking.length}/100`);
  if (writing.length < 20) missing.push(`письмо: ${writing.length}/20`);
  if (missing.length) {
    console.warn('ВНИМАНИЕ, контент неполный:', missing.join('; '));
  }

  await clearContent();
  console.log('Старые учебные данные очищены.');

  const course = await prisma.course.create({ data: COURSE });
  const levelMap = new Map();
  for (const level of levels) {
    const row = await prisma.level.create({
      data: { ...level, courseId: course.id },
    });
    levelMap.set(level.code, row);
  }
  const moduleMap = new Map();
  for (const module of modules) {
    const row = await prisma.module.create({
      data: {
        levelId: levelMap.get(module.level).id,
        number: module.number,
        title: module.title,
        description: module.description,
        goal: module.goal,
      },
    });
    moduleMap.set(`${module.level}-${module.number}`, row);
  }
  const weekMap = new Map();
  for (const week of weeks) {
    const row = await prisma.week.create({
      data: {
        moduleId: moduleMap.get(`${week.level}-${week.module}`).id,
        number: week.number,
        title: week.title,
        goal: week.goal,
        dailyPlan: { days: [] },
      },
    });
    weekMap.set(week.number, row);
  }
  console.log(`Курс: ${levels.length} уровней, ${modules.length} модулей, ${weekMap.size} недель.`);

  // Grammar, examples and one lesson per grammar topic.
  const topicMap = new Map();
  const lessonMap = new Map();
  let exerciseCount = 0;
  const exerciseBank = [];
  const vocabExercises = [];

  for (const topicData of grammarTopics) {
    const level = levelMap.get(topicData.level);
    if (!level) continue;
    const weekDef = weeks.find((week) => week.grammar.includes(topicData.slug));
    const week = weekDef ? weekMap.get(weekDef.number) : null;
    const topic = await prisma.grammarTopic.create({
      data: {
        levelId: level.id,
        slug: topicData.slug,
        title: topicData.title,
        titleRu: topicData.titleRu,
        level: topicData.level,
        order: topicData.order,
        summary: topicData.summary,
        theoryMd: topicData.theoryMd,
        tables: topicData.tables || [],
        commonMistakes: topicData.commonMistakes || [],
        icon: topicData.icon || 'book-open',
        examples: {
          create: (topicData.examples || []).map((example, index) => ({
            en: example.en,
            ru: example.ru,
            note: example.note || null,
            order: index,
          })),
        },
      },
    });
    topicMap.set(topic.slug, topic);

    const lesson = await prisma.lesson.create({
      data: {
        weekId: week?.id || null,
        grammarTopicId: topic.id,
        slug: topic.slug,
        title: topic.titleRu,
        subtitle: topic.title,
        level: topicData.level,
        type: 'GRAMMAR',
        order: topicData.order,
        objectives: [
          `Понять правило «${topicData.titleRu}».`,
          'Разобрать примеры и типичные ошибки.',
          'Выполнить упражнения и применить правило в речи.',
        ],
        content: { grammarSlug: topic.slug },
        durationMin: topicData.level === 'A1' ? 40 : 50,
        xp: topicData.level === 'A1' ? 35 : topicData.level === 'A2' ? 45 : 55,
        sections: {
          create: [
            { kind: 'objectives', title: 'Цели урока', content: { items: [topicData.summary] }, order: 0 },
            { kind: 'theory', title: 'Теория', content: { grammarSlug: topic.slug }, order: 1 },
            { kind: 'examples', title: 'Примеры', content: { grammarSlug: topic.slug }, order: 2 },
            { kind: 'practice', title: 'Практика', content: { hint: 'Выполните упражнения ниже и отметьте урок завершённым.' }, order: 3 },
          ],
        },
      },
    });
    lessonMap.set(topic.slug, lesson);

    const sets = buildQuestionSet(topicData);
    for (const set of sets) {
      const exercise = await prisma.exercise.create({
        data: {
          slug: `${topic.slug}-${set.kind}`,
          title: set.title,
          instruction: set.instruction,
          level: topicData.level,
          type: set.type,
          difficulty: topicData.level === 'A1' ? 1 : topicData.level === 'A2' ? 2 : 3,
          xp: 12,
          topicId: topic.id,
          lessonId: lesson.id,
          skill: 'GRAMMAR',
          questions: {
            create: set.questions.map((question, index) => ({ ...question, order: index })),
          },
        },
      });
      exerciseCount += 1;
      for (const question of set.questions) {
        exerciseBank.push({
          ...question,
          skill: 'GRAMMAR',
          topicId: topic.id,
          topicSlug: topic.slug,
          exerciseSlug: exercise.slug,
        });
      }
    }
  }
  console.log(`Грамматика: ${topicMap.size} тем, ${exerciseCount} упражнений.`);

  // Vocabulary categories and words.
  let wordCount = 0;
  for (const categoryData of vocabulary.categories) {
    const category = await prisma.vocabularyCategory.create({
      data: {
        slug: categoryData.slug,
        title: categoryData.title,
        titleRu: categoryData.titleRu,
        description: categoryData.description || null,
        icon: categoryData.icon || 'book',
        order: vocabulary.categories.indexOf(categoryData),
      },
    });
    const words = [];
    for (const wordData of categoryData.words) {
      const word = await prisma.vocabularyWord.create({
        data: {
          categoryId: category.id,
          word: wordData.word,
          translation: wordData.translation,
          ipa: wordData.ipa || null,
          pos: wordData.pos || null,
          level: LEVEL_ORDER.includes(wordData.level) ? wordData.level : 'A2',
          example: wordData.example,
          exampleRu: wordData.exampleRu,
          collocations: wordData.collocations || [],
          notes: wordData.notes || null,
          examples: {
            create: [{ en: wordData.example, ru: wordData.exampleRu, order: 0 }],
          },
        },
      });
      words.push(word);
      wordCount += 1;
    }
    const vocabExercise = buildVocabularyExercise(category, words);
    if (vocabExercise) vocabExercises.push(vocabExercise);
  }
  console.log(`Словарь: ${wordCount} слов в ${vocabulary.categories.length} категориях.`);

  for (const data of vocabExercises) {
    const category = await prisma.vocabularyCategory.findUnique({ where: { id: data.categoryId } });
    if (!category) continue;
    const exercise = await prisma.exercise.create({
      data: {
        slug: data.slug,
        title: data.title,
        instruction: data.instruction,
        level: data.level,
        type: data.type,
        difficulty: data.level === 'A1' ? 1 : data.level === 'A2' ? 2 : 3,
        xp: 12,
        skill: 'VOCABULARY',
        questions: { create: data.questions.map((question, index) => ({ ...question, order: index })) },
      },
    });
    exerciseCount += 1;
    for (const question of data.questions) {
      exerciseBank.push({ ...question, skill: 'VOCABULARY', topicId: null, exerciseSlug: exercise.slug, categorySlug: category.slug });
    }
  }

  // Videos.
  for (const videoData of videos) {
    const topic = videoData.grammarSlug ? topicMap.get(videoData.grammarSlug) : null;
    await prisma.videoMaterial.create({
      data: {
        slug: videoData.slug,
        title: videoData.title,
        description: videoData.description,
        youtubeId: videoData.youtubeId,
        sourceUrl: videoData.sourceUrl,
        channel: videoData.channel,
        level: videoData.level,
        category: videoData.category,
        durationSec: videoData.durationSec || null,
        thumbnailUrl: videoData.thumbnailUrl,
        objectives: videoData.objectives || [],
        keyWords: videoData.keyWords || [],
        preQuestions: videoData.preQuestions || [],
        postQuestions: videoData.postQuestions || [],
        grammarTopicId: topic?.id || null,
        isVerified: Boolean(videoData.isVerified),
        verifiedAt: videoData.isVerified ? new Date() : null,
      },
    });
  }
  console.log(`Видео: ${videos.length}.`);

  for (const item of listening) {
    await prisma.listeningMaterial.create({
      data: {
        slug: item.slug,
        title: item.title,
        description: item.description,
        source: item.source || 'English Platform (original)',
        sourceUrl: item.sourceUrl || null,
        audioUrl: item.audioUrl,
        level: item.level,
        category: item.category,
        transcript: item.transcript,
        vocabulary: item.vocabulary || [],
        questions: item.questions || [],
        durationSec: item.durationSec || null,
        isOriginal: true,
      },
    });
  }
  for (const item of reading) {
    await prisma.readingMaterial.create({
      data: {
        slug: item.slug,
        title: item.title,
        description: item.description,
        level: item.level,
        category: item.category,
        text: item.text,
        wordCount: item.wordCount || wordsOfSentence(item.text).length,
        newWords: item.newWords || [],
        questions: item.questions || [],
        summaryTask: item.summaryTask,
      },
    });
  }
  for (const item of speaking) {
    await prisma.speakingTask.create({
      data: {
        slug: item.slug,
        title: item.title,
        description: item.description,
        level: item.level,
        category: item.category,
        questions: item.questions || [],
        sampleAnswers: item.sampleAnswers || [],
        usefulPhrases: item.usefulPhrases || [],
        dialogue: item.dialogue || [],
        task: item.task,
        minSeconds: item.minSeconds || 60,
      },
    });
  }
  for (const item of writing) {
    await prisma.writingTask.create({
      data: {
        slug: item.slug,
        title: item.title,
        description: item.description,
        level: item.level,
        category: item.category,
        instructions: item.instructions,
        minWords: item.minWords,
        maxWords: item.maxWords,
        example: item.example,
        usefulPhrases: item.usefulPhrases || [],
        checklist: item.checklist || [],
      },
    });
  }
  console.log(`Listening: ${listening.length}, Reading: ${reading.length}, Speaking: ${speaking.length}, Writing: ${writing.length}.`);

  // Tests and diagnostic.
  const testDefs = [];
  for (const weekDef of weeks) {
    const topicSlugs = weekDef.grammar;
    const topicIds = topicSlugs.map((slug) => topicMap.get(slug)?.id).filter(Boolean);
    const pool = exerciseBank.filter((question) => question.topicId && topicIds.includes(question.topicId));
    const vocabPool = exerciseBank.filter((question) => question.skill === 'VOCABULARY');
    const selected = [
      ...pickQuestions(shuffle(pool), 5, (question) => ['MULTIPLE_CHOICE', 'ERROR_CORRECTION'].includes(question.type)),
      ...pickQuestions(shuffle(pool), 2, (question) => ['FILL_BLANKS', 'TRUE_FALSE'].includes(question.type)),
      ...pickQuestions(shuffle(vocabPool), 1),
    ].slice(0, 8);
    if (weekDef.testType === 'INTERMEDIATE' || weekDef.testType === 'FINAL') {
      const levelPool = exerciseBank.filter((question) => {
        const topic = grammarTopics.find((row) => row.slug === question.topicSlug);
        return topic?.level === weekDef.level;
      });
      testDefs.push({
        slug: `week-${weekDef.number}-exam`,
        title: weekDef.testType === 'FINAL' ? 'Финальный экзамен B1' : `Промежуточная аттестация ${weekDef.level}`,
        description: weekDef.testType === 'FINAL' ? 'Итоговая проверка всего курса B1.' : `Проверка уровня ${weekDef.level} по всем темам этапа.`,
        type: weekDef.testType,
        level: weekDef.level,
        weekNumber: weekDef.number,
        timeLimitMin: weekDef.testType === 'FINAL' ? 60 : 45,
        passScore: weekDef.testType === 'FINAL' ? 75 : 70,
        questions: pickQuestions(shuffle(levelPool), weekDef.testType === 'FINAL' ? 40 : 30),
      });
    } else {
      testDefs.push({
        slug: `week-${weekDef.number}-test`,
        title: `Тест недели ${weekDef.number}: ${weekDef.title}`,
        description: `Контрольная работа по темам недели. Цель: ${weekDef.goal}`,
        type: 'WEEKLY',
        level: weekDef.level,
        weekNumber: weekDef.number,
        timeLimitMin: 20,
        passScore: 70,
        questions: selected,
      });
    }
  }

  const moduleCheckWeeks = [4, 8, 12, 16, 20, 28, 32];
  for (const weekNumber of moduleCheckWeeks) {
    const weekDef = weeks.find((week) => week.number === weekNumber);
    const moduleWeeks = weeks.filter((week) => week.level === weekDef.level && week.module === weekDef.module);
    const topicIdsForModule = moduleWeeks.flatMap((week) => week.grammar.map((slug) => topicMap.get(slug)?.id).filter(Boolean));
    const pool = exerciseBank.filter((question) => question.topicId && topicIdsForModule.includes(question.topicId));
    const moduleQuestions = [
      ...pickQuestions(shuffle(pool), 12, (question) => ['MULTIPLE_CHOICE', 'ERROR_CORRECTION'].includes(question.type)),
      ...pickQuestions(shuffle(pool), 8, (question) => question.type === 'FILL_BLANKS'),
    ].slice(0, 20);
    if (moduleQuestions.length >= 10) {
      testDefs.push({
        slug: `module-${weekDef.module}-check`,
        title: `Расширенная проверка: модуль ${weekDef.module} (${weekDef.level})`,
        description: `Проверка после ${moduleWeeks.length} недель модуля. ${moduleQuestions.length} вопросов, порог 70%.`,
        type: 'MODULE',
        level: weekDef.level,
        weekNumber,
        timeLimitMin: 30,
        passScore: 70,
        questions: moduleQuestions,
      });
    }
  }

  const diagnosticPool = exerciseBank.filter((question) => ['MULTIPLE_CHOICE', 'FILL_BLANKS', 'ERROR_CORRECTION'].includes(question.type));
  const diagnosticA1 = exerciseBank.filter((question) => {
    const topic = grammarTopics.find((row) => row.slug === question.topicSlug);
    return topic?.level === 'A1' && ['MULTIPLE_CHOICE', 'FILL_BLANKS', 'ERROR_CORRECTION'].includes(question.type);
  });
  const diagnosticA2 = exerciseBank.filter((question) => {
    const topic = grammarTopics.find((row) => row.slug === question.topicSlug);
    return topic?.level === 'A2' && ['MULTIPLE_CHOICE', 'FILL_BLANKS'].includes(question.type);
  });
  testDefs.unshift({
    slug: 'diagnostic-a1',
    title: 'Диагностический тест A1',
    description: '30 заданий, которые покажут сильные стороны и пробелы на уровне A1. Не переживайте из-за результата: тест нужен для построения маршрута.',
    type: 'DIAGNOSTIC',
    level: 'A1',
    weekNumber: null,
    timeLimitMin: 25,
    passScore: 0,
    questions: [...pickQuestions(shuffle(diagnosticA1), 24), ...pickQuestions(shuffle(diagnosticA2), 6)],
  });

  for (const testDef of testDefs) {
    const questions = uniqueBy(
      testDef.questions,
      (question) => `${question.prompt}|${JSON.stringify(question.options)}`,
    ).slice(0, testDef.type === 'FINAL' ? 40 : testDef.type === 'INTERMEDIATE' ? 30 : testDef.type === 'DIAGNOSTIC' ? 30 : 8);
    if (questions.length < 4) {
      console.warn(`Пропущен тест ${testDef.slug}: мало вопросов (${questions.length})`);
      continue;
    }
    await prisma.test.create({
      data: {
        slug: testDef.slug,
        title: testDef.title,
        description: testDef.description,
        type: testDef.type,
        level: testDef.level,
        weekId: testDef.weekNumber ? weekMap.get(testDef.weekNumber).id : null,
        timeLimitMin: testDef.timeLimitMin,
        passScore: testDef.passScore,
        questions: {
          create: questions.map((question, index) => ({
            order: index,
            type: question.type,
            skill: question.skill || 'GRAMMAR',
            prompt: question.prompt,
            promptRu: question.promptRu || null,
            options: question.options || null,
            correctAnswer: question.correctAnswer,
            explanation: question.explanation,
            topicId: question.topicId || null,
            points: question.points || 1,
          })),
        },
      },
    });
  }
  console.log(`Тесты: ${testDefs.length}.`);

  const achievements = [
    ['first-step', 'Первый шаг', 'Завершите первый урок.', 'footprints', { type: 'lessons_completed', gte: 1 }, 20],
    ['five-lessons', 'Разгон', 'Завершите 5 уроков.', 'book-open-check', { type: 'lessons_completed', gte: 5 }, 50],
    ['ten-lessons', 'В ритме', 'Завершите 10 уроков.', 'calendar-check', { type: 'lessons_completed', gte: 10 }, 80],
    ['fifty-lessons', 'Половина пути', 'Завершите 50 уроков.', 'milestone', { type: 'lessons_completed', gte: 50 }, 200],
    ['words-100', 'Сотня слов', 'Выучите 100 слов.', 'spell-check', { type: 'words_known', gte: 100 }, 100],
    ['words-500', 'Словарный запас', 'Выучите 500 слов.', 'library-big', { type: 'words_known', gte: 500 }, 250],
    ['words-1500', 'Лексикон', 'Выучите 1500 слов.', 'graduation-cap', { type: 'words_known', gte: 1500 }, 500],
    ['streak-7', 'Неделя без пропусков', 'Занимайтесь 7 дней подряд.', 'flame', { type: 'streak', gte: 7 }, 100],
    ['streak-30', 'Месяц дисциплины', 'Занимайтесь 30 дней подряд.', 'flame', { type: 'streak', gte: 30 }, 300],
    ['first-test', 'Первая проверка', 'Пройдите первый тест.', 'clipboard-check', { type: 'tests_passed', gte: 1 }, 50],
    ['five-tests', 'Экзаменатор', 'Пройдите 5 тестов.', 'badge-check', { type: 'tests_passed', gte: 5 }, 150],
    ['first-recording', 'Голос уверенности', 'Запишите первую разговорную практику.', 'mic', { type: 'speaking_recordings', gte: 1 }, 50],
    ['ten-recordings', 'Говорю свободно', 'Сделайте 10 голосовых записей.', 'mic-vocal', { type: 'speaking_recordings', gte: 10 }, 200],
    ['first-writing', 'Первое эссе', 'Сдайте первую письменную работу.', 'pen-line', { type: 'writing_submitted', gte: 1 }, 50],
    ['ten-writings', 'Автор', 'Сдайте 10 письменных работ.', 'notebook-pen', { type: 'writing_submitted', gte: 10 }, 200],
    ['listening-10', 'Слушаю и понимаю', 'Выполните 10 заданий аудирования.', 'headphones', { type: 'listening_completed', gte: 10 }, 100],
    ['reading-10', 'Читатель', 'Прочитайте 10 текстов.', 'book-open', { type: 'reading_completed', gte: 10 }, 100],
    ['videos-10', 'Кинозал', 'Посмотрите 10 видеоуроков.', 'play-circle', { type: 'videos_completed', gte: 10 }, 100],
    ['xp-1000', 'Тысяча XP', 'Наберите 1000 XP.', 'zap', { type: 'xp', gte: 1000 }, 100],
    ['xp-5000', 'Пять тысяч XP', 'Наберите 5000 XP.', 'trophy', { type: 'xp', gte: 5000 }, 300],
    ['level-a2', 'Уровень A2', 'Подтвердите уровень A2.', 'arrow-up-right', { type: 'level', value: 'A2' }, 300],
    ['level-b1', 'Уровень B1', 'Подтвердите уровень B1.', 'crown', { type: 'level', value: 'B1' }, 500],
    ['course-50', 'Половина курса', 'Пройдите 50% курса.', 'chart-no-axes-combined', { type: 'lessons_completed', gte: 32 }, 250],
    ['course-100', 'Курс пройден', 'Завершите все уроки курса.', 'rocket', { type: 'lessons_completed', gte: 63 }, 500],
  ];
  await prisma.achievement.createMany({
    data: achievements.map(([slug, title, description, icon, criterion, xpReward], index) => ({
      slug, title, description, icon, criterion, xpReward, order: index,
    })),
  });
  console.log(`Достижения: ${achievements.length}.`);

  // Rich, specific daily plans based on the actual seeded content.
  const allListening = await prisma.listeningMaterial.findMany({ orderBy: { slug: 'asc' } });
  const allReading = await prisma.readingMaterial.findMany({ orderBy: { slug: 'asc' } });
  const allSpeaking = await prisma.speakingTask.findMany({ orderBy: { slug: 'asc' } });
  const allWriting = await prisma.writingTask.findMany({ orderBy: { slug: 'asc' } });
  const allVideos = await prisma.videoMaterial.findMany({ orderBy: { slug: 'asc' } });
  const allTests = await prisma.test.findMany({ where: { weekId: { not: null } } });
  const allExercises = await prisma.exercise.findMany({ where: { topicId: { not: null } } });

  for (const weekDef of weeks) {
    const week = weekMap.get(weekDef.number);
    const grammarLessons = weekDef.grammar.map((slug) => lessonMap.get(slug)).filter(Boolean);
    const reviewPool = grammarTopics
      .filter((topic) => topic.level === weekDef.level && !weekDef.grammar.includes(topic.slug))
      .map((topic) => lessonMap.get(topic.slug))
      .filter(Boolean);
    const plannedLessons = [...grammarLessons];
    let reviewIndex = weekDef.number % Math.max(1, reviewPool.length);
    while (plannedLessons.length < 2 && reviewPool.length) {
      const candidate = reviewPool[reviewIndex % reviewPool.length];
      if (!plannedLessons.some((lesson) => lesson.id === candidate.id)) plannedLessons.push(candidate);
      reviewIndex += 1;
      if (reviewIndex > reviewPool.length * 2) break;
    }
    const exercises = allExercises.filter((exercise) => plannedLessons.some((lesson) => lesson.id === exercise.lessonId));
    const lessonLabel = (lesson) => (lesson && !weekDef.grammar.includes(lesson.slug) ? `Повторение: ${lesson.title}` : lesson?.title);
    const videosForWeek = allVideos.filter((video) => weekDef.grammar.includes(video.grammarSlug)).slice(0, 2);
    const listening1 = allListening[(weekDef.number * 2) % Math.max(1, allListening.length)];
    const listening2 = allListening[(weekDef.number * 2 + 1) % Math.max(1, allListening.length)];
    const reading = allReading[(weekDef.number - 1) % Math.max(1, allReading.length)];
    const speaking1 = allSpeaking[(weekDef.number * 3) % Math.max(1, allSpeaking.length)];
    const speaking2 = allSpeaking[(weekDef.number * 3 + 1) % Math.max(1, allSpeaking.length)];
    const writing = allWriting[(weekDef.number - 1) % Math.max(1, allWriting.length)];
    const test = allTests.find((row) => row.weekId === week.id);
    const moduleTest = allTests.find((row) => row.weekId === week.id && row.type === 'MODULE');

    const rawDays = [
      {
        day: 1, label: 'Понедельник',
        tasks: [
          plannedLessons[0] && { type: 'grammar', title: lessonLabel(plannedLessons[0]), ref: plannedLessons[0].slug, minutes: 40, description: weekDef.grammar.includes(plannedLessons[0].slug) ? 'Теория, таблицы, примеры и видео по теме.' : 'Повторение темы A1 перед аттестацией.' },
          { type: 'vocabulary', title: `Новые слова: ${weekDef.vocab[0]}`, ref: weekDef.vocab[0], minutes: 25, description: 'Изучите 15 новых слов и добавьте их в личный словарь.' },
          videosForWeek[0] && { type: 'video', title: videosForWeek[0].title, ref: videosForWeek[0].slug, minutes: 20, description: 'Посмотрите видео, выполните задания до и после просмотра.' },
          { type: 'review', title: 'Повторение слов', ref: null, minutes: 15, description: 'Повторите карточки, которые система назначила на сегодня.' },
        ].filter(Boolean),
      },
      {
        day: 2, label: 'Вторник',
        tasks: [
          exercises[0] && { type: 'practice', title: exercises[0].title, ref: exercises[0].slug, minutes: 30, description: 'Выполните упражнения и разберите объяснения к ошибкам.' },
          listening1 && { type: 'listening', title: listening1.title, ref: listening1.slug, minutes: 35, description: 'Прослушайте аудио, ответьте на вопросы, проверьте транскрипт.' },
          { type: 'vocabulary', title: 'Слова из контекста', ref: weekDef.vocab[0], minutes: 20, description: 'Выпишите 10 слов из аудирования и составьте с ними предложения.' },
          { type: 'review', title: 'Слова на повторение', ref: null, minutes: 15, description: 'Пройдите карточки до конца очереди.' },
        ].filter(Boolean),
      },
      {
        day: 3, label: 'Среда',
        tasks: [
          plannedLessons[1] && { type: 'grammar', title: lessonLabel(plannedLessons[1]), ref: plannedLessons[1].slug, minutes: 40, description: weekDef.grammar.includes(plannedLessons[1].slug) ? 'Новая грамматическая тема: теория и примеры.' : 'Повторение ещё одной темы перед экзаменом.' },
          speaking1 && { type: 'speaking', title: speaking1.title, ref: speaking1.slug, minutes: 30, description: 'Ответьте на вопросы и запишите речь на 60–90 секунд.' },
          { type: 'vocabulary', title: `Слова: ${weekDef.vocab[1] || weekDef.vocab[0]}`, ref: weekDef.vocab[1] || weekDef.vocab[0], minutes: 20, description: 'Пополните словарь по теме недели.' },
          videosForWeek[1] && { type: 'video', title: videosForWeek[1].title, ref: videosForWeek[1].slug, minutes: 20, description: 'Разберите вторую тему через видео.' },
        ].filter(Boolean),
      },
      {
        day: 4, label: 'Четверг',
        tasks: [
          exercises[1] && { type: 'practice', title: exercises[1].title, ref: exercises[1].slug, minutes: 25, description: 'Практика второй грамматической темы.' },
          reading && { type: 'reading', title: reading.title, ref: reading.slug, minutes: 35, description: 'Прочитайте текст, выпишите слова и ответьте на вопросы.' },
          writing && { type: 'writing', title: writing.title, ref: writing.slug, minutes: 30, description: 'Напишите черновик, проверьте по критериям и сдайте работу.' },
          { type: 'review', title: 'Слова на повторение', ref: null, minutes: 15, description: 'Вернитесь к словам, которые пока не запомнились.' },
        ].filter(Boolean),
      },
      {
        day: 5, label: 'Пятница',
        tasks: [
          plannedLessons[2] && { type: 'grammar', title: lessonLabel(plannedLessons[2]), ref: plannedLessons[2].slug, minutes: 30, description: 'Третья тема недели: теория и ключевые примеры.' },
          listening2 && { type: 'listening', title: listening2.title, ref: listening2.slug, minutes: 30, description: 'Аудирование с вопросами на детали и главную мысль.' },
          speaking2 && { type: 'speaking', title: speaking2.title, ref: speaking2.slug, minutes: 25, description: 'Разговорная практика: запишите ответ и послушайте себя.' },
          exercises[2] && { type: 'practice', title: exercises[2].title, ref: exercises[2].slug, minutes: 25, description: 'Дополнительная практика и работа над ошибками.' },
          { type: 'vocabulary', title: 'Закрепление лексики', ref: weekDef.vocab[0], minutes: 15, description: 'Повторите слова недели и добавьте сложные в избранное.' },
        ].filter(Boolean),
      },
      {
        day: 6, label: 'Суббота',
        tasks: [
          test && { type: 'test', title: test.title, ref: test.slug, minutes: 25, description: 'Контрольная работа недели. Цель — не менее 70%.' },
          moduleTest && { type: 'test', title: moduleTest.title, ref: moduleTest.slug, minutes: 30, description: 'Расширенная проверка модуля раз в 4 недели.' },
          { type: 'review', title: 'Разбор слабых мест', ref: null, minutes: 30, description: 'Откройте «Мои слабые места» и проработайте темы с низкой точностью.' },
          videosForWeek[0] && { type: 'video', title: videosForWeek[0].title, ref: videosForWeek[0].slug, minutes: 20, description: 'Пересмотрите видео с паузами и повторите фразы.' },
          { type: 'review', title: 'Повторение слов', ref: null, minutes: 20, description: 'Догоните просроченные карточки.' },
        ].filter(Boolean),
      },
      {
        day: 7, label: 'Воскресенье',
        tasks: [
          { type: 'review', title: 'Лёгкое повторение', ref: null, minutes: 20, description: 'Повторите 10–15 слов и одну грамматическую таблицу. Без нового материала.' },
        ],
      },
    ];
    const days = rawDays.map((day) => ({
      ...day,
      minutes: day.tasks.reduce((sum, task) => sum + (task.minutes || 0), 0),
    }));


    await prisma.week.update({
      where: { id: week.id },
      data: {
        dailyPlan: {
          days,
          weeklyTest: test ? { slug: test.slug, title: test.title } : null,
          grammarTopics: weekDef.grammar,
          vocabulary: weekDef.vocab,
        },
      },
    });
  }
  console.log('Календарный план на 34 недели создан.');

  const adminEmail = process.env.ADMIN_EMAIL || 'admin@english.local';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin12345!';
  const adminHash = await bcrypt.hash(adminPassword, 12);
  await prisma.user.upsert({
    where: { email: adminEmail },
    create: {
      name: 'Администратор',
      email: adminEmail,
      passwordHash: adminHash,
      role: 'ADMIN',
      profile: { create: { onboardingCompleted: true, currentLevel: 'B1', currentWeek: 1 } },
    },
    update: { role: 'ADMIN' },
  });
  console.log(`Администратор: ${adminEmail}`);

  const counts = {
    grammarTopics: await prisma.grammarTopic.count(),
    words: await prisma.vocabularyWord.count(),
    videos: await prisma.videoMaterial.count(),
    listening: await prisma.listeningMaterial.count(),
    reading: await prisma.readingMaterial.count(),
    speaking: await prisma.speakingTask.count(),
    writing: await prisma.writingTask.count(),
    exercises: await prisma.exercise.count(),
    questions: await prisma.exerciseQuestion.count(),
    tests: await prisma.test.count(),
    testQuestions: await prisma.testQuestion.count(),
  };
  console.log('Итог:', counts);
  if (counts.exercises < 300) console.warn(`ВНИМАНИЕ: упражнений меньше 300 (${counts.exercises}).`);
  if (counts.videos < 60) console.warn(`ВНИМАНИЕ: видео меньше 60 (${counts.videos}).`);
  if (counts.words < 1500) console.warn(`ВНИМАНИЕ: слов меньше 1500 (${counts.words}).`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
