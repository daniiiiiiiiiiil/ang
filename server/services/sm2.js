import { normalizeText } from '../utils/helpers.js';

/**
 * SM-2 variant. Quality is derived server-side from correctness and response time,
 * additionally considering the word's current ease and previous lapses.
 */
export function calculateSm2({ correct, responseMs, easeFactor, intervalDays, repetitions, lapses }) {
  let quality;
  if (!correct) {
    quality = responseMs < 4000 ? 2 : 1;
  } else if (responseMs <= 3500) {
    quality = 5;
  } else if (responseMs <= 8000) {
    quality = 4;
  } else {
    quality = 3;
  }

  let newEase = Math.max(
    1.3,
    easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)),
  );
  let newInterval;
  let newRepetitions;
  let newLapses = lapses;

  if (quality < 3) {
    newRepetitions = 0;
    newInterval = 1;
    newLapses += 1;
    newEase = Math.max(1.3, newEase - 0.15);
  } else {
    newRepetitions = repetitions + 1;
    if (newRepetitions === 1) newInterval = 1;
    else if (newRepetitions === 2) newInterval = 3;
    else newInterval = Math.round(Math.max(1, intervalDays) * newEase);
  }

  newInterval = Math.min(newInterval, 180);
  return {
    quality,
    easeFactor: Number(newEase.toFixed(3)),
    intervalDays: newInterval,
    repetitions: newRepetitions,
    lapses: newLapses,
    status: newRepetitions >= 4 && newInterval >= 21 ? 'KNOWN' : 'LEARNING',
  };
}

export function gradeReviewAnswer(mode, word, answer) {
  const expected = word.translation;
  if (mode === 'en-ru') {
    return normalizeText(answer) === normalizeText(expected);
  }
  if (mode === 'ru-en' || mode === 'context') {
    const variants = [word.word, word.word.replace(/^to\s+/i, '')];
    return variants.some((variant) => normalizeText(answer) === normalizeText(variant));
  }
  return false;
}

export function reviewModeFor(repetitions, example) {
  const modes = ['en-ru', 'ru-en', 'context', 'en-ru', 'ru-en'];
  const mode = modes[Math.min(repetitions, modes.length - 1)];
  if (mode === 'context' && !normalizeText(example).includes(normalizeText(' '))) return 'ru-en';
  return mode;
}

export function blankExample(example, word) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`\\b${escaped}\\b`, 'i');
  if (!regex.test(example)) return null;
  return example.replace(regex, '_____');
}
