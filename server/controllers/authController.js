import bcrypt from 'bcrypt';
import { prisma } from '../config/prisma.js';
import { HttpError } from '../utils/http.js';
import { publicUser } from '../utils/helpers.js';

const BCRYPT_ROUNDS = 12;

function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => (error ? reject(error) : resolve()));
  });
}

function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((error) => (error ? reject(error) : resolve()));
  });
}

export async function register(req, res) {
  const { name, email, password } = req.body;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new HttpError(409, 'Пользователь с таким email уже существует');
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      profile: { create: {} },
    },
    include: { profile: true },
  });
  await regenerateSession(req);
  req.session.userId = user.id;
  await saveSession(req);
  res.status(201).json({ user: publicUser(user) });
}

export async function login(req, res) {
  const { email, password } = req.body;
  const user = await prisma.user.findUnique({ where: { email }, include: { profile: true } });
  if (!user) throw new HttpError(401, 'Неверный email или пароль');
  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) throw new HttpError(401, 'Неверный email или пароль');
  await regenerateSession(req);
  req.session.userId = user.id;
  await saveSession(req);
  res.json({ user: publicUser(user) });
}

export async function logout(req, res) {
  await new Promise((resolve, reject) => {
    req.session.destroy((error) => (error ? reject(error) : resolve()));
  });
  res.clearCookie('english.sid');
  res.json({ ok: true });
}

export async function me(req, res) {
  res.json({ user: publicUser(req.user) });
}

export async function updateProfile(req, res) {
  const data = req.body;
  const user = await prisma.user.update({
    where: { id: req.user.id },
    data: {
      ...(data.name ? { name: data.name } : {}),
      profile: {
        update: {
          ...(data.daysPerWeek ? { daysPerWeek: data.daysPerWeek } : {}),
          ...(data.minutesPerDay ? { minutesPerDay: data.minutesPerDay } : {}),
          ...(data.timezone ? { timezone: data.timezone } : {}),
        },
      },
    },
    include: { profile: true },
  });
  res.json({ user: publicUser(user) });
}

export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) throw new HttpError(422, 'Текущий пароль неверен');
  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
  res.json({ ok: true });
}
