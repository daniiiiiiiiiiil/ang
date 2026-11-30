import { ZodError } from 'zod';
import { HttpError } from '../utils/http.js';

export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    try {
      const parsed = schema.parse(req[source]);
      req[source] = parsed;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        return next(
          new HttpError(
            422,
            'Проверьте правильность заполнения полей',
            error.issues.map((issue) => ({
              path: issue.path.join('.'),
              message: issue.message,
            })),
          ),
        );
      }
      next(error);
    }
  };
}

export function requireJson(req, _res, next) {
  if (!['POST', 'PUT', 'PATCH'].includes(req.method)) return next();
  const hasBody = Number(req.headers['content-length'] || 0) > 0 || Boolean(req.headers['transfer-encoding']);
  if (!hasBody) return next();
  if (!req.is('application/json') && !req.is('multipart/form-data')) {
    return next(new HttpError(415, 'Ожидается JSON'));
  }
  next();
}
