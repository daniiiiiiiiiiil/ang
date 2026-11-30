import { randomBytes } from 'node:crypto';

export function normalizeText(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .replace(/[.!?]+$/g, '')
    .trim();
}

export function normalizeToken(value) {
  return normalizeText(value).replace(/[,;:]+$/g, '');
}

export function stripArticles(value) {
  return normalizeText(value).replace(/^(a|an|the|to)\s+/, '');
}

export function sameText(a, b) {
  return normalizeText(a) === normalizeText(b);
}

export function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function uniqueBy(array, keyFn) {
  const seen = new Set();
  return array.filter((item) => {
    const key = keyFn(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function todayKey(date = new Date(), timeZone = 'Europe/Moscow') {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function daysBetween(a, b) {
  const start = new Date(a);
  const end = new Date(b);
  start.setUTCHours(0, 0, 0, 0);
  end.setUTCHours(0, 0, 0, 0);
  return Math.round((end - start) / 86_400_000);
}

export function makeToken(bytes = 24) {
  return randomBytes(bytes).toString('base64url');
}

export function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    xp: user.xp,
    streak: user.streak,
    longestStreak: user.longestStreak,
    createdAt: user.createdAt,
    profile: user.profile || null,
  };
}
