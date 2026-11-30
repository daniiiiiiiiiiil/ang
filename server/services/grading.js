import { normalizeText, normalizeToken } from '../utils/helpers.js';

const ORDER_TYPES = new Set(['WORD_ORDER', 'SENTENCE_BUILDING']);

function acceptedVariants(correctAnswer) {
  if (correctAnswer === null || correctAnswer === undefined) return [];
  if (typeof correctAnswer === 'string') return [correctAnswer];
  if (Array.isArray(correctAnswer)) return correctAnswer.map(String);
  if (typeof correctAnswer === 'object') {
    if (Array.isArray(correctAnswer.accepted)) return correctAnswer.accepted.map(String);
    if (typeof correctAnswer.accepted === 'string') return [correctAnswer.accepted];
  }
  return [];
}

function compareOrder(userAnswer, correctAnswer) {
  const user = Array.isArray(userAnswer) ? userAnswer.map(normalizeToken) : normalizeText(userAnswer).split(' ');
  const expected = Array.isArray(correctAnswer) ? correctAnswer.map(normalizeToken) : normalizeText(correctAnswer).split(' ');
  return user.length === expected.length && user.every((token, i) => token === expected[i]);
}

function compareMatching(userAnswer, correctAnswer) {
  if (!userAnswer || typeof userAnswer !== 'object' || !correctAnswer || typeof correctAnswer !== 'object') {
    return false;
  }
  const expectedKeys = Object.keys(correctAnswer);
  if (expectedKeys.length !== Object.keys(userAnswer).length) return false;
  return expectedKeys.every(
    (key) => normalizeToken(userAnswer[key]) === normalizeToken(correctAnswer[key]),
  );
}

/**
 * Grades a single answer using only server-side stored correctAnswer.
 * Returns { correct, partial, expected }.
 */
export function gradeAnswer(question, answer) {
  const { type, correctAnswer } = question;

  if (type === 'MATCHING') {
    const correct = compareMatching(answer, correctAnswer);
    return { correct, partial: correct ? 1 : 0, expected: correctAnswer };
  }

  if (ORDER_TYPES.has(type)) {
    const correct = compareOrder(answer, correctAnswer);
    return { correct, partial: correct ? 1 : 0, expected: correctAnswer };
  }

  if (correctAnswer && typeof correctAnswer === 'object' && Array.isArray(correctAnswer.blanks)) {
    const user = Array.isArray(answer) ? answer : [answer];
    const matched = correctAnswer.blanks.map((blank, index) => {
      const variants = Array.isArray(blank) ? blank : [blank];
      return variants.some((variant) => normalizeText(variant) === normalizeText(user[index]));
    });
    const partial = matched.filter(Boolean).length / Math.max(1, matched.length);
    return { correct: matched.every(Boolean), partial, expected: correctAnswer.blanks };
  }

  const variants = acceptedVariants(correctAnswer);
  if (Array.isArray(answer)) {
    // Text answer sent as a one-element array is tolerated.
    if (answer.length === 1 && variants.length) {
      return {
        correct: variants.some((variant) => normalizeText(variant) === normalizeText(answer[0])),
        partial: variants.some((variant) => normalizeText(variant) === normalizeText(answer[0])) ? 1 : 0,
        expected: variants,
      };
    }
  }
  const correct = variants.some((variant) => normalizeText(variant) === normalizeText(answer));
  return { correct, partial: correct ? 1 : 0, expected: variants };
}

export function gradeQuestionSet(questions, answers = {}) {
  const feedback = questions.map((question) => {
    const answer = answers[question.id];
    const result = gradeAnswer(question, answer);
    return {
      questionId: question.id,
      answer: answer ?? null,
      correct: result.correct,
      partial: result.partial,
      expected: result.expected,
      explanation: question.explanation,
      points: question.points,
      earned: result.correct ? question.points : 0,
    };
  });
  const score = feedback.reduce((sum, item) => sum + item.earned, 0);
  const maxScore = questions.reduce((sum, item) => sum + item.points, 0);
  return { feedback, score, maxScore };
}

export function sanitizeQuestion(question) {
  return {
    id: question.id,
    type: question.type,
    prompt: question.prompt,
    promptRu: question.promptRu,
    options: question.options,
    pairs: question.pairs,
    audioUrl: question.audioUrl,
    points: question.points,
    order: question.order,
  };
}
