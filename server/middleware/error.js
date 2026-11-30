import { HttpError } from '../utils/http.js';
import { config } from '../config/env.js';

export function notFound(req, _res, next) {
  next(new HttpError(404, 'Страница или ресурс не найдены'));
}

export function errorHandler(error, req, res, _next) {
  const status = error.status || 500;
  if (status >= 500) console.error(error);
  const payload = {
    error: status >= 500 ? 'Внутренняя ошибка сервера' : error.message,
  };
  if (error.details) payload.details = error.details;
  if (!config.isProduction && status >= 500) payload.stack = error.stack;
  res.status(status).json(payload);
}
