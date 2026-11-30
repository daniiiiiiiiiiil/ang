import { HttpError } from '../utils/http.js';

export function requireAuth(req, _res, next) {
  if (!req.session?.userId) return next(new HttpError(401, 'Требуется авторизация'));
  next();
}

export function optionalAuth(req, _res, next) {
  next();
}

export function requireAdmin(req, _res, next) {
  if (!req.session?.userId) return next(new HttpError(401, 'Требуется авторизация'));
  if (req.user?.role !== 'ADMIN') return next(new HttpError(403, 'Недостаточно прав'));
  next();
}
