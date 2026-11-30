import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { createApp } from '../server/app.js';
import { prisma } from '../server/config/prisma.js';

const app = createApp();
const stamp = Date.now();
const user1 = { name: 'Test One', email: `one-${stamp}@example.com`, password: 'Password123!' };
const user2 = { name: 'Test Two', email: `two-${stamp}@example.com`, password: 'Password123!' };
const admin = { name: 'Admin', email: `admin-${stamp}@example.com`, password: 'Password123!' };

let exerciseId;
let testId;
let writingTaskId;
let wordId;
let wordTranslation;
let user1Id;
let user2Id;
let adminId;

const agent1 = request.agent(app);
const agent2 = request.agent(app);
const adminAgent = request.agent(app);

beforeAll(async () => {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "users", "user_profiles", "courses", "levels", "modules", "weeks", "lessons",
      "lesson_sections", "grammar_topics", "grammar_examples",
      "vocabulary_categories", "vocabulary_words", "word_examples",
      "user_vocabulary", "vocabulary_reviews",
      "exercises", "exercise_questions", "exercise_attempts", "question_attempts",
      "tests", "test_questions", "test_attempts",
      "listening_materials", "listening_attempts", "reading_materials", "reading_attempts",
      "speaking_tasks", "speaking_recordings", "writing_tasks", "writing_submissions",
      "video_materials", "video_progress", "learning_sessions",
      "achievements", "user_achievements"
    CASCADE
  `);

  const course = await prisma.course.create({
    data: { slug: 'test-course', title: 'Test Course', isPublished: true },
  });
  const level = await prisma.level.create({
    data: { courseId: course.id, code: 'A1', title: 'A1', order: 1, targetWeeks: 1 },
  });
  const topic = await prisma.grammarTopic.create({
    data: {
      levelId: level.id,
      slug: 'test-topic',
      title: 'Test Topic',
      titleRu: 'Тестовая тема',
      level: 'A1',
      order: 1,
      summary: 'Summary',
      theoryMd: 'Theory',
      tables: [],
      commonMistakes: [],
    },
  });
  await prisma.lesson.create({
    data: {
      grammarTopicId: topic.id,
      slug: 'test-lesson',
      title: 'Test Lesson',
      level: 'A1',
      objectives: [],
      xp: 10,
    },
  });
  const exercise = await prisma.exercise.create({
    data: {
      slug: 'test-exercise',
      title: 'Test Exercise',
      instruction: 'Choose',
      level: 'A1',
      type: 'MULTIPLE_CHOICE',
      topicId: topic.id,
      questions: {
        create: [
          {
            order: 0,
            type: 'MULTIPLE_CHOICE',
            prompt: 'She ___ a student.',
            options: ['is', 'are'],
            correctAnswer: 'is',
            explanation: 'She is.',
          },
          {
            order: 1,
            type: 'FILL_BLANKS',
            prompt: 'I ___ to school.',
            correctAnswer: 'go',
            explanation: 'I go.',
          },
        ],
      },
    },
    include: { questions: true },
  });
  exerciseId = exercise.id;
  const questionRows = await prisma.exerciseQuestion.findMany({ where: { exerciseId } });
  exercise.questionIds = questionRows.map((q) => q.id);

  const test = await prisma.test.create({
    data: {
      slug: 'test-test',
      title: 'Test Test',
      description: 'Test',
      type: 'WEEKLY',
      level: 'A1',
      passScore: 50,
      questions: {
        create: [
          {
            order: 0,
            type: 'MULTIPLE_CHOICE',
            skill: 'GRAMMAR',
            prompt: 'She ___ here.',
            options: ['is', 'are'],
            correctAnswer: 'is',
            explanation: 'She is.',
          },
          {
            order: 1,
            type: 'MULTIPLE_CHOICE',
            skill: 'GRAMMAR',
            prompt: 'They ___ here.',
            options: ['is', 'are'],
            correctAnswer: 'are',
            explanation: 'They are.',
          },
        ],
      },
    },
    include: { questions: true },
  });
  testId = test.id;

  const writing = await prisma.writingTask.create({
    data: {
      slug: 'test-writing',
      title: 'Test Writing',
      description: 'Test',
      level: 'A1',
      category: 'personal',
      instructions: 'Write',
      minWords: 2,
      maxWords: 50,
      example: 'Hello.',
      usefulPhrases: [],
      checklist: [],
    },
  });
  writingTaskId = writing.id;

  const category = await prisma.vocabularyCategory.create({
    data: { slug: 'test-category', title: 'Test', titleRu: 'Тест', order: 1 },
  });
  const target = await prisma.vocabularyWord.create({
    data: {
      categoryId: category.id,
      word: 'apple',
      translation: 'яблоко',
      level: 'A1',
      example: 'I eat an apple.',
      exampleRu: 'Я ем яблоко.',
    },
  });
  wordId = target.id;
  wordTranslation = target.translation;
  for (const [word, translation] of [['bread', 'хлеб'], ['milk', 'молоко'], ['water', 'вода']]) {
    await prisma.vocabularyWord.create({
      data: {
        categoryId: category.id,
        word,
        translation,
        level: 'A1',
        example: `I like ${word}.`,
        exampleRu: `Я люблю ${translation}.`,
      },
    });
  }

  adminId = (
    await prisma.user.create({
      data: {
        name: admin.name,
        email: admin.email,
        passwordHash: await bcrypt.hash(admin.password, 4),
        role: 'ADMIN',
        profile: { create: { onboardingCompleted: true } },
      },
    })
  ).id;

  await agent1.post('/api/auth/register').send(user1).expect(201);
  const me1 = await agent1.get('/api/auth/me').expect(200);
  user1Id = me1.body.user.id;

  await agent2.post('/api/auth/register').send(user2).expect(201);
  const me2 = await agent2.get('/api/auth/me').expect(200);
  user2Id = me2.body.user.id;

  await agent1.post(`/api/vocabulary/${wordId}/add`).expect(201);
  await adminAgent.post('/api/auth/login').send({ email: admin.email, password: admin.password }).expect(200);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('authentication and sessions', () => {
  it('returns health status', async () => {
    const response = await request(app).get('/api/health').expect(200);
    expect(response.body.ok).toBe(true);
  });

  it('rejects protected routes without a session', async () => {
    await request(app).get('/api/progress/dashboard').expect(401);
  });

  it('returns current user and logs out with a bodyless POST', async () => {
    const me = await agent1.get('/api/auth/me').expect(200);
    expect(me.body.user.email).toBe(user1.email);
    await agent1.post('/api/auth/logout').expect(200);
    await agent1.get('/api/auth/me').expect(401);
    await agent1.post('/api/auth/login').send({ email: user1.email, password: user1.password }).expect(200);
  });

  it('rejects duplicate registration and wrong passwords', async () => {
    await request(app).post('/api/auth/register').send(user1).expect(409);
    await request(app).post('/api/auth/login').send({ email: user1.email, password: 'WrongPass123' }).expect(401);
  });
});

describe('exercise grading', () => {
  it('grades answers on the server and stores question attempts', async () => {
    const detail = await agent1.get(`/api/exercises/${exerciseId}`).expect(200);
    expect(detail.body.exercise.questions).toHaveLength(2);
    expect(detail.body.exercise.questions[0]).not.toHaveProperty('correctAnswer');

    const answers = {
      [detail.body.exercise.questions[0].id]: 'is',
      [detail.body.exercise.questions[1].id]: 'goes',
    };
    const result = await agent1.post(`/api/exercises/${exerciseId}/submit`).send({ answers, durationSec: 40 }).expect(200);
    expect(result.body.attempt.score).toBe(1);
    expect(result.body.attempt.maxScore).toBe(2);
    expect(result.body.feedback.filter((item) => item.correct)).toHaveLength(1);
    const attempts = await prisma.questionAttempt.count({ where: { userId: user1Id } });
    expect(attempts).toBeGreaterThanOrEqual(2);
  });
});

describe('tests', () => {
  it('grades a test without trusting the client', async () => {
    const detail = await agent1.get(`/api/tests/${testId}`).expect(200);
    const [first, second] = detail.body.test.questions;
    const result = await agent1
      .post(`/api/tests/${testId}/submit`)
      .send({ answers: { [first.id]: 'is', [second.id]: 'is' }, durationSec: 60 })
      .expect(200);
    expect(result.body.attempt.score).toBe(1);
    expect(result.body.attempt.maxScore).toBe(2);
    expect(result.body.attempt.passed).toBe(true);
    const attempt = await prisma.testAttempt.findFirst({ where: { userId: user1Id, testId } });
    expect(attempt).toBeTruthy();
  });
});

describe('vocabulary SM-2', () => {
  it('returns a due card and updates the review schedule', async () => {
    const queue = await agent1.get('/api/vocabulary/review?limit=10').expect(200);
    const card = queue.body.items.find((item) => item.wordId === wordId);
    expect(card).toBeTruthy();
    const result = await agent1
      .post('/api/vocabulary/review')
      .send({ wordId, mode: card.mode, answer: card.mode === 'en-ru' ? wordTranslation : 'apple', responseMs: 1200 })
      .expect(200);
    expect(result.body.correct).toBe(true);
    expect(result.body.intervalDays).toBeGreaterThanOrEqual(1);
    const row = await prisma.userVocabulary.findUnique({ where: { userId_wordId: { userId: user1Id, wordId } } });
    expect(row.repetitions).toBe(1);
    expect(row.nextReviewAt.getTime()).toBeGreaterThan(Date.now());
  });
});

describe('writing isolation', () => {
  it('does not expose one user’s writing to another user', async () => {
    await agent1
      .post('/api/writing/submissions')
      .send({ taskId: writingTaskId, content: 'This is my private draft for the test.', status: 'SUBMITTED' })
      .expect(201);
    const mine = await agent1.get(`/api/writing/${writingTaskId}`).expect(200);
    expect(mine.body.task.submissions).toHaveLength(1);
    const other = await agent2.get(`/api/writing/${writingTaskId}`).expect(200);
    expect(other.body.task.submissions).toHaveLength(0);
  });
});

describe('admin authorization', () => {
  it('blocks regular users and allows admins', async () => {
    await agent2.get('/api/admin/stats').expect(403);
    const response = await adminAgent.get('/api/admin/stats').expect(200);
    expect(response.body).toHaveProperty('users');
    expect(response.body.users).toBeGreaterThanOrEqual(3);
  });

  it('lists users and content for admin', async () => {
    const users = await adminAgent.get('/api/admin/users').expect(200);
    expect(users.body.items.some((user) => user.email === user1.email)).toBe(true);
    const words = await adminAgent.get('/api/admin/content/vocabulary').expect(200);
    expect(words.body.total).toBeGreaterThanOrEqual(4);
  });
});

describe('user-scoped statistics', () => {
  it('only reports the current user’s data', async () => {
    const first = await agent1.get('/api/statistics').expect(200);
    const second = await agent2.get('/api/statistics').expect(200);
    expect(first.body.overview.totalExercises).toBeGreaterThan(0);
    expect(second.body.overview.totalExercises).toBe(0);
    expect(second.body.overview.wordsStudied).toBe(0);
  });
});

describe('password change', () => {
  it('changes the password and allows login with the new one', async () => {
    const fresh = request.agent(app);
    await fresh.post('/api/auth/login').send({ email: user2.email, password: user2.password }).expect(200);
    await fresh
      .post('/api/auth/password')
      .send({ currentPassword: user2.password, newPassword: 'NewPassword123!' })
      .expect(200);
    await request(app).post('/api/auth/login').send({ email: user2.email, password: 'NewPassword123!' }).expect(200);
    await request(app).post('/api/auth/login').send({ email: user2.email, password: user2.password }).expect(401);
  });
});
