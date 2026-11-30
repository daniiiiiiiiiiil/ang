import { config } from '../config/env.js';
import { HttpError } from '../utils/http.js';

// SameSite=Lax already blocks cross-site POST cookies in modern browsers.
// This origin check is a second, explicit layer for the JSON API.
export function csrfOriginGuard(req, _res, next) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  const origin = req.get('origin');
  const referer = req.get('referer');
  const expectedHost = req.get('host');
  if (!origin && !referer) return next(); // curl / tests / same-origin nav

  try {
    const source = origin || new URL(referer).origin;
    const sourceUrl = new URL(source);
    const hostMatches = sourceUrl.host === expectedHost;
    const configuredMatches = source === config.appUrl;
    if (!hostMatches && !configuredMatches) {
      return next(new HttpError(403, 'Запрос с недопустимого источника'));
    }
  } catch {
    return next(new HttpError(403, 'Некорректный источник запроса'));
  }
  next();
}
