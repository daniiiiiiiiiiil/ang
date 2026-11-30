import { z } from 'zod';

export const reviewSubmitSchema = z.object({
  wordId: z.string().min(1),
  mode: z.enum(['en-ru', 'ru-en', 'context']),
  answer: z.union([z.string(), z.array(z.string())]),
  responseMs: z.number().int().min(0).max(120000).optional().default(0),
});

export const addWordSchema = z.object({
  wordId: z.string().min(1).optional(),
});

export const wordQuerySchema = z.object({
  category: z.string().optional(),
  level: z.enum(['A1', 'A2', 'B1']).optional(),
  search: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const customWordSchema = z.object({
  word: z.string().trim().min(1).max(80),
  translation: z.string().trim().min(1).max(160),
  example: z.string().trim().max(300).optional(),
  exampleRu: z.string().trim().max(300).optional(),
});
