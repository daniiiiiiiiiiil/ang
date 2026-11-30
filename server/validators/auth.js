import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Имя должно содержать минимум 2 символа').max(80),
  email: z.string().trim().toLowerCase().email('Введите корректный email').max(254),
  password: z
    .string()
    .min(8, 'Пароль должен содержать минимум 8 символов')
    .max(72, 'Пароль слишком длинный')
    .regex(/[A-Za-zА-Яа-я]/, 'Пароль должен содержать букву')
    .regex(/\d/, 'Пароль должен содержать цифру'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Введите корректный email'),
  password: z.string().min(1, 'Введите пароль').max(72),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  daysPerWeek: z.number().int().min(3).max(7).optional(),
  minutesPerDay: z.number().int().min(30).max(240).optional(),
  timezone: z.string().trim().min(3).max(64).optional(),
});

export const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: z.string().min(8, 'Новый пароль должен содержать минимум 8 символов').max(72)
    .regex(/[A-Za-zА-Яа-я]/, 'Пароль должен содержать букву')
    .regex(/\d/, 'Пароль должен содержать цифру'),
});
