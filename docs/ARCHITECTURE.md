# Архитектура и решения

## Поток запроса

```
Browser
  ├─ HTML-страница
  ├─ ES-модуль страницы (js/*.js)
  ├─ api.js ── fetch ──┐
  └─ компоненты UI     │
                       ▼
                 Express (server/app.js)
                   ├─ Helmet / CSP / rate limit / session
                   ├─ loadUser + Origin guard
                   ├─ /api/* routes
                   ├─ controllers → services → Prisma
                   └─ static client/ + /audio
                       │
                       ▼
                   PostgreSQL
```

Frontend не содержит бизнес-логики проверки ответов. Все правильные ответы и критерии хранятся на сервере. Клиент отправляет только введённые ответы, а сервер возвращает score, правильные ответы и объяснения после сдачи.

## Модульный монолит

- `server/routes` — HTTP-маршруты и права доступа.
- `server/services` — доменная логика: grading, SM-2, прогресс, тесты, статистика, достижения, рекомендации, writing, speaking.
- `server/controllers` — только auth-контроллер (сессии/пароли).
- `server/validators` — Zod-схемы.
- `server/middleware` — security, auth, ошибки, валидация.
- `prisma` — единая схема и seed.

Сервисы не знают о `req/res`, поэтому их можно тестировать отдельно.

## Модель обучения

1. **Диагностика** создаёт `UserProfile.weaknesses`, `studyPlan`, `currentWeek`, `diagnosticScore`.
2. **Week.dailyPlan** хранит конкретные задачи на 7 дней: тип, ref, минуты, описание. Dashboard превращает ref в URL.
3. **LessonProgress** фиксирует завершение урока и XP.
4. **ExerciseAttempt + QuestionAttempt** дают не только score, но и по-вопросную аналитику для слабых тем.
5. **UserVocabulary + VocabularyReview** реализуют SM-2.
6. **TestAttempt** хранит историю и обновляет текущую неделю/уровень после аттестаций.
7. **LearningSession** агрегирует время и XP для статистики.
8. **Recommendations** группируют `QuestionAttempt` по topic/skill и предлагают упражнения.

## Интервальное повторение

Используется SM-2-вариант:

- качество ответа вычисляется на сервере из правильности и времени ответа;
- учитываются текущий ease factor, интервал, число повторений и laps;
- при ошибке интервал сбрасывается на 1 день, ease снижается;
- при успехе: 1 → 3 → `round(interval * ease)` дней, максимум 180;
- статус `KNOWN` после 4 успешных повторений и интервала ≥21 день;
- каждый ответ пишется в `VocabularyReview`.

## Сессии и безопасность

- `express-session` + `connect-pg-simple`, таблица `session` создаётся автоматически.
- Cookie: `english.sid`, HttpOnly, SameSite=Lax, Secure в production.
- bcrypt 12 раундов.
- Zod на входе; Prisma на выходе.
- Origin guard для POST/PUT/PATCH/DELETE, разрешены same-host и `APP_URL`.
- Rate limit: 30/15 мин на auth, 1200/15 мин на API.
- CSP разрешает только self, YouTube iframe/thumbnails и blob/media.
- Multer: только audio/*, 15 МБ, файлы в приватной папке, доступ по владельцу.

## Медиа

- YouTube ролики не скачиваются; используется `youtube-nocookie.com/embed`.
- Видео-метаданные и ссылка на оригинал хранятся в БД.
- Аудирование: 50 оригинальных транскриптов + MP3 в `client/assets/audio/listening`, отдаются Express по `/audio/...`.
- Записи пользователя: `storage/recordings/{userId}`; отдача через `/api/speaking/recordings/:id` после проверки владельца.
- Для production с эфемерным диском рекомендуется S3/R2.

## Тестирование

- Vitest + Supertest: auth, сессии, grading, SM-2, ownership, RBAC, статистика, смена пароля.
- Puppeteer: загрузка всех страниц, урок, упражнение, аудио, чтение, словарь, письмо, тест, мобильное меню, админка.
- `scripts/validate-content.js`: полнота и целостность JSON.
- `scripts/verify-videos.js`: проверка доступности YouTube oEmbed.
