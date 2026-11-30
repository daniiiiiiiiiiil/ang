# English Path — платформа изучения английского A1 → B1

Полноценная персональная онлайн-школа: диагностика, 34-недельный маршрут, грамматика, словарь с интервальным повторением, видео, аудирование, чтение, говорение с записью голоса, письмо, упражнения, тесты и статистика. Весь контент и прогресс хранятся в PostgreSQL и доступны внутри одного сайта.

> Это не макет. Проект запускается локально, имеет авторизацию, серверную проверку ответов, адаптивный интерфейс, админку и тесты.

## Содержание

1. [Что реализовано](#что-реализовано)
2. [Стек](#стек)
3. [Структура](#структура)
4. [Требования](#требования)
5. [Быстрый запуск с вашей PostgreSQL](#быстрый-запуск-с-вашей-postgresql)
6. [Запуск через Docker](#запуск-через-docker)
7. [Переменные окружения](#переменные-окружения)
8. [Миграции и seed](#миграции-и-seed)
9. [Проверка проекта](#проверка-проекта)
10. [Деплой](#деплой)
11. [Резервное копирование](#резервное-копирование)
12. [Безопасность](#безопасность)
13. [Источники и лицензии](#источники-и-лицензии)

## Что реализовано

- **Диагностика A1**: 30 заданий, разбивка по темам и навыкам, рекомендуемая стартовая неделя, персональный фокус.
- **Курс на 34 недели**: 12 модулей, ежедневные планы на 7 дней недели, еженедельные контрольные, аттестации A1/A2 и финальный B1. Методика и таблица недель — в [`docs/CURRICULUM.md`](docs/CURRICULUM.md).
- **65 грамматических тем**: подробная теория на русском, таблицы, примеры, типичные ошибки, отдельная страница урока, видео и практика.
- **1900 слов и выражений** в 38 категориях: перевод, IPA, часть речи, CEFR, пример и перевод примера.
- **SM-2**: очередь «Повторение сегодня», режимы EN→RU, RU→EN и пропуск в контексте; сервер учитывает правильность, время ответа и историю.
- **65 видеоуроков** с официальных YouTube-каналов: встроенный плеер, цели, ключевые слова, вопросы до/после, отметка просмотра.
- **50 материалов аудирования** с MP3, транскриптами, словарём и вопросами.
- **30 текстов для чтения** A1–B1: вопросы, новые слова, пересказ, добавление незнакомого слова в личный словарь.
- **100 разговорных тем**: вопросы, образцы ответов, фразы, диалоги, запись через MediaRecorder.
- **20 письменных заданий**: редактор, подсчёт слов, автосохранение черновиков, история, критерии самопроверки.
- **363 упражнения / 1860 вопросов**: 13 типов заданий, объяснение после каждого ответа.
- **42 теста / 434 вопроса**: диагностика, 34 недельные контрольные (включая аттестации), 7 расширенных проверок модулей и финал B1.
- **Адаптивные рекомендации**: слабые темы и навыки на основе реальных ответов.
- **Статистика и геймификация**: Chart.js, XP, streak, достижения, карта активности.
- **Админка**: CRUD контента, пользователи, импорт/экспорт JSON, общая статистика.
- **Светлая и тёмная темы**, мобильная версия, доступная навигация.

## Стек

- **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES Modules), Fetch API, Chart.js, Lucide. Без React/Next/Vue/TypeScript/JSX и сборщиков.
- **Backend:** Node.js 20+, Express 4 (ES Modules), REST API, Prisma ORM 6, Zod, bcrypt, express-session, Helmet, express-rate-limit, Multer.
- **БД:** PostgreSQL, Prisma Migrations, Prisma Seed.
- **Тесты:** Vitest + Supertest, плюс Puppeteer smoke/interaction-тесты.

Схема запроса:

```
Browser → HTML/CSS/JS → Express REST API → Prisma → PostgreSQL
```

В production Express отдаёт и статический frontend, и API с одного домена — cookies работают без CORS.

## Структура

```
english-platform/
├── client/                 # HTML, CSS, ES-модули, аудио и vendor-библиотеки
│   ├── index.html
│   ├── login.html
│   ├── register.html
│   ├── onboarding.html
│   ├── pages/              # dashboard, course, lesson, grammar, vocabulary, ...
│   ├── css/
│   ├── js/
│   └── assets/
├── server/
│   ├── config/             # env, Prisma client
│   ├── middleware/         # auth, csrf, validation, errors
│   ├── routes/             # REST endpoints
│   ├── controllers/
│   ├── services/           # grading, SM-2, progress, statistics, ...
│   ├── validators/
│   ├── utils/
│   ├── app.js
│   └── index.js
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   ├── content/            # JSON-контент и curriculum.js
│   └── seed.js
├── scripts/                # db-start, validate, import, backup, video/audio builders
├── tests/                  # Vitest/Supertest + browser tests
├── docs/                   # ER, deployment, backup
├── Dockerfile
├── docker-compose.yml
├── render.yaml
└── README.md
```

## Требования

- Node.js **20.11+** (проверено на Node 24).
- PostgreSQL **15+** (проверено на PostgreSQL 18).
- npm 10+.
- Для Docker-варианта — Docker Desktop / Docker Engine с Compose.
- Для записи голоса — современный браузер с MediaRecorder и разрешением на микрофон.

## Быстрый запуск с вашей PostgreSQL

Проект **не создаёт и не запускает PostgreSQL**. Никаких фоновых кластеров, `.pgdata` и окон с `postgres.exe`: базу вы создаёте один раз сами, приложение только подключается к ней.

### 1. Создайте базы

Откройте **pgAdmin → Query Tool** или `psql` (например, `C:\Postgresql\bin\psql.exe -U postgres -h localhost -p 5432`) и выполните:

```sql
CREATE DATABASE english_platform;
```

`english_platform` — единственная база, необходимая для работы сайта. Отдельную тестовую базу создавать не нужно, если вы не собираетесь запускать интеграционные тесты.

Если хотите отдельного пользователя, а не `postgres`:

```sql
CREATE ROLE english LOGIN PASSWORD 'придумайте-пароль';
CREATE DATABASE english_platform OWNER english;
```

Порт по умолчанию — **5432**. Если у вас другой порт, укажите его в `.env`.

### 2. Пропишите подключение

```powershell
cd E:\английский\english-platform
Copy-Item .env.example .env
```

Откройте `.env` и замените строку:

```env
DATABASE_URL="postgresql://postgres:ВАШ_ПАРОЛЬ@127.0.0.1:5432/english_platform?schema=public"
```

Если создали пользователя `english`:

```env
DATABASE_URL="postgresql://english:ВАШ_ПАРОЛЬ@127.0.0.1:5432/english_platform?schema=public"
```

Пароль с символами `@ : / ? #` нужно закодировать в URL (например, `@` → `%40`). Если пароль не нужен (trust-аутентификация), оставьте `postgres@127.0.0.1:5432`.

### 3. Проверьте подключение

```powershell
npm install
npm run db:check
```

`db:check` — обычный Node.js-скрипт. Он ничего не запускает и не создаёт; только проверяет подключение к вашей базе.

### 4. Миграции, контент и запуск

```powershell
npm run prisma:generate
npm run prisma:deploy
npm run seed
npm start
```

Откройте **http://localhost:3000**.

`seed` загружает 34-недельный курс в вашу базу. Повторный `seed` пересоздаёт контент и очищает учебный прогресс; для обычного запуска он не нужен.

Администратор по умолчанию (из `.env`):

- email: `admin@english.local`
- пароль: `Admin12345!`

Сразу смените пароль в профиле или задайте свои `ADMIN_EMAIL` / `ADMIN_PASSWORD` до первого `seed`.

### Если база уже создана, но приложение не подключается

- Проверьте, что служба PostgreSQL запущена.
- Проверьте порт: у вас может быть `5432`, а не `5433`.
- Проверьте имя базы: `english_platform`.
- Запустите `npm run db:check` — он покажет точную причину.

## Запуск через Docker (необязательно)

Для обычной локальной разработки Docker не нужен: запустите PostgreSQL как службу Windows и используйте команды выше. Раздел ниже — отдельный вариант запуска через Docker Compose.

```bash
cp .env.example .env
# задайте SESSION_SECRET и пароль администратора
docker compose up -d --build
```

Сайт: **http://localhost:3000**.

При первом запуске контейнер сам применяет миграции и загружает контент (`ensure-seed`), если база пуста. Повторный запуск не пересоздаёт контент.

Проверить, что контент загружен:

```bash
docker compose exec app node scripts/ensure-seed.js
```

Остановить:

```bash
docker compose down
```

Удалить данные вместе с volume:

```bash
docker compose down -v
```

## Переменные окружения

Смотрите [`.env.example`](.env.example).

| Переменная | Назначение |
|---|---|
| `DATABASE_URL` | строка подключения PostgreSQL |
| `SESSION_SECRET` | секрет cookie-сессий, ≥32 символов в production |
| `PORT` | порт Express (по умолчанию 3000) |
| `APP_URL` | публичный URL для проверки Origin |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | создание администратора при seed |
| `TRUST_PROXY` | `true` за reverse proxy |
| `UPLOAD_DIR` | папка записей голоса |
| `MAX_RECORDING_MB` | лимит размера записи |

## Миграции и seed

```bash
npm run prisma:generate   # генерация клиента
npm run prisma:deploy     # применить существующие миграции (production)
npm run prisma:migrate    # dev-миграция при изменении schema
npm run seed              # загрузить/пересоздать учебный контент
npm run import:course     # validate + seed
npm run validate:content  # проверка полноты JSON-контента
```

`seed` пересоздаёт учебный контент и связанный прогресс. Пользователи и их аккаунты сохраняются, но `lessonProgress`, попытки, записи и словарные карточки очищаются. Для обычного обновления контента используйте админку/импорт, чтобы не затронуть прогресс.

## Проверка проекта

```bash
# 1. Применить миграции к тестовой БД (она должна быть создана заранее)
$env:DATABASE_URL="postgresql://postgres:ВАШ_ПАРОЛЬ@127.0.0.1:5432/english_platform_test?schema=public"
npx prisma migrate deploy

# 2. Интеграционные тесты (нужна отдельная тестовая БД; настройте TEST_DATABASE_URL временно)
npm test

# 3. Контент
npm run validate:content

# 4. Видео (нужен интернет)
npm run verify:videos

# 5. Браузерный smoke-тест (нужен Chrome и запущенный сервер)
npm run test:browser
```

Проверено: **12 интеграционных тестов**, браузерные сценарии для всех основных страниц, урок, упражнение, аудио, чтение, повторение слов, письмо, тест и мобильное меню.

## Основные API-маршруты

| Метод | Маршрут | Назначение |
|---|---|---|
| POST | `/api/auth/register`, `/login`, `/logout` | сессии и аккаунт |
| GET | `/api/auth/me` | текущий пользователь |
| GET | `/api/progress/dashboard` | данные Dashboard |
| GET | `/api/progress/course` | дерево курса с прогрессом |
| GET | `/api/courses/lessons/:id` | урок, теория, видео, упражнения |
| GET | `/api/grammar`, `/api/grammar/:slug` | грамматика |
| GET | `/api/vocabulary` | словарь с фильтрами |
| GET/POST | `/api/vocabulary/review` | очередь и ответ SM-2 |
| POST | `/api/exercises/:id/submit` | серверная проверка упражнения |
| POST | `/api/tests/:id/submit` | серверная проверка теста |
| GET | `/api/videos`, `/api/listening`, `/api/reading` | медиатека |
| POST | `/api/speaking/:id/recordings` | загрузка записи |
| POST | `/api/writing/submissions` | черновик/сдача работы |
| GET | `/api/statistics`, `/api/statistics/weak-spots` | статистика и рекомендации |
| GET | `/api/achievements` | достижения |
| CRUD | `/api/admin/content/:resource` | админка |
| GET | `/api/admin/export-all` | резервная копия контента |

Правильные ответы не отдаются до сдачи: `GET` упражнения/теста возвращает вопросы без `correctAnswer`, проверка выполняется на сервере.

## Деплой

Подробно: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

Рекомендуемый бесплатный вариант для личного проекта:

- **Render Free Web Service** — один Node.js-сервис, отдающий frontend и API.
- **Neon Free PostgreSQL** — внешняя база.
- Один публичный URL, деплой из GitHub.

Ограничения: free web-сервисы могут засыпать, а диск эфемерный (записи голоса могут исчезнуть при redeploy). Для постоянного хранения записей нужен S3-совместимый bucket или платный диск. Neon имеет лимиты хранения/вычислений. Актуальные лимиты проверяйте на сайтах провайдеров.

`render.yaml` — пример конфигурации. Секреты задаются в Render Dashboard, не в Git.

## Резервное копирование

```bash
npm run backup
```

Скрипт использует `pg_dump --format=custom` и кладёт дамп в `backups/`. Восстановление и настройка — в [`docs/BACKUP.md`](docs/BACKUP.md).

## Безопасность

- Пароли — bcrypt (12 раундов), не хранятся в открытом виде.
- Сессии — HttpOnly, SameSite=Lax, Secure в production, хранение в PostgreSQL.
- CSRF — SameSite + проверка Origin для мутаций.
- Helmet, CSP, rate limiting, Zod-валидация.
- Prisma исключает SQL-инъекции; вывод экранируется на клиенте.
- Проверка ролей и владения данными: пользователь не видит чужие записи, письменные работы, прогресс и статистику.
- Multer ограничивает размер и тип аудиофайлов.
- Секреты — только в `.env`, не в Git.

## Источники и лицензии

- Толкования и переводы слов: открытый словарь [`iuzhakov/English-Russian-vocabulary`](https://github.com/iuzhakov/English-Russian-vocabulary).
- Уровни CEFR и части речи: [`Maximax67/Words-CEFR-Dataset`](https://github.com/Maximax67/Words-CEFR-Dataset).
- IPA: [`ipa-dict`](https://github.com/Kotarski/ipa-dict) (en_UK).
- Примеры употребления составлены для учебного плана English Path; грамматические объяснения, тексты, аудиотранскрипты, разговорные темы и письменные задания оригинальны.
- Видео: официальные YouTube-каналы; используются только встраиваемые ролики через YouTube Embed, ссылки ведут на оригинал.
- Аудирование: оригинальные тексты платформы; MP3 озвучены TTS для личного обучения. При публичном размещении проверьте условия использования TTS-провайдера.
- Chart.js (MIT), Lucide (ISC).

Материалы курса оригинальны или взяты из открытых источников с указанием. Если вы публикуете платформу публично, проверьте лицензии и условия каждого источника.
