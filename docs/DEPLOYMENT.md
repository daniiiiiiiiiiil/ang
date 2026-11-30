# Деплой

Документ описывает практический бесплатный вариант: **Render Free Web Service + Neon Free PostgreSQL**. Это не единственный вариант; подойдут Railway, Koyeb, Fly.io или собственный VPS, если у них есть актуальный бесплатный/дешёвый тариф.

> Тарифы и лимиты меняются. Перед деплоем проверьте актуальные условия на сайте провайдера.

## 1. Подготовка репозитория

1. Создайте Git-репозиторий и отправьте проект на GitHub.
2. Убедитесь, что `.env`, `.pgdata`, `node_modules`, `storage/recordings` и `data-sources` не попали в Git.
3. Проверьте локально:

```bash
npm ci
npx prisma generate
npm test
npm run validate:content
```

## 2. База данных Neon

1. Зарегистрируйтесь в Neon и создайте проект PostgreSQL.
2. Скопируйте строку подключения с `sslmode=require`, например:

```
postgresql://user:password@ep-xxx.eu-central-1.aws.neon.tech/english_platform?sslmode=require
```

3. В Neon создайте отдельную БД, если строка ведёт не в `english_platform`.

Prisma с PostgreSQL Neon работает по обычной строке подключения. Пул соединений Neon можно использовать, если он поддерживает `sslmode=require`; для приложения достаточно обычного хоста.

## 3. Render Web Service

1. New → Web Service → подключите GitHub-репозиторий.
2. Runtime: **Node**.
3. Build Command:

```bash
npm ci --no-audit --no-fund && npx prisma generate
```

4. Start Command:

```bash
npx prisma migrate deploy && node scripts/ensure-seed.js && node server/index.js
```

5. Health Check Path: `/api/health`.
6. Environment Variables:

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | строка Neon |
| `SESSION_SECRET` | случайная строка 48+ символов |
| `ADMIN_EMAIL` | ваш email |
| `ADMIN_PASSWORD` | сильный пароль |
| `APP_URL` | `https://ваш-сервис.onrender.com` |
| `TRUST_PROXY` | `true` |
| `UPLOAD_DIR` | `storage/recordings` |
| `MAX_RECORDING_MB` | `15` |

7. Deploy. Первый запуск применит миграции и загрузит контент, если БД пуста (`ensure-seed.js`).
8. Откройте URL, зарегистрируйтесь и пройдите диагностику.
9. Смените пароль администратора после первого входа.

`render.yaml` в корне — пример инфраструктуры как кода; секреты в нём не хранятся.

## 4. Ограничения бесплатного варианта

- **Render Free**: web-сервис может засыпать после периода бездействия, первый запрос после сна медленный; CPU/RAM ограничены; локальный диск эфемерный. Записи голоса, загруженные в `storage/recordings`, могут исчезнуть при redeploy/restart.
- **Neon Free**: ограничены хранилище, вычисления и число проектов; возможен autosuspend. Проверьте актуальные лимиты.
- **YouTube**: встраивание может быть недоступно в отдельных регионах/сетях. Платформа показывает ссылку на оригинал.
- **TTS-аудио**: 50 MP3 входят в репозиторий; при публичном размещении проверьте условия TTS-провайдера.

Если записи голоса важны постоянно, подключите S3-совместимое хранилище (Cloudflare R2, Backblaze B2, Supabase Storage) и замените файловое сохранение в `server/services/speaking.js` на загрузку в bucket. Это единственное место, где хранится файл.

## 5. Альтернативы

### Railway / Koyeb / Fly.io

Подходит тот же Node-сервис. Нужны:

- `DATABASE_URL` на внешний PostgreSQL;
- `SESSION_SECRET`;
- `TRUST_PROXY=true`;
- persistent volume для `storage/recordings`, если он поддерживается тарифом.

### Docker на VPS

```bash
git clone <repo>
cd english-platform
cp .env.example .env
# отредактируйте .env: SESSION_SECRET, ADMIN_PASSWORD
docker compose up -d --build
```

В `docker-compose.yml` используется контейнер PostgreSQL и volume. Для HTTPS поставьте Caddy/Nginx reverse proxy и включите `TRUST_PROXY=true`.

## 6. После деплоя

- `GET /api/health` → `{ ok: true }`.
- Регистрация → диагностика → Dashboard.
- Проверить видео, аудио, упражнение, тест, запись голоса.
- Проверить `/pages/admin.html` под администратором.
- Сделать `npm run backup` локально или настроить `pg_dump` в CI.
- Настроить регулярные бэкапы Neon (встроенные snapshots или внешний cron).

## 7. Обновление

1. Сначала сделайте backup.
2. Примените миграции: `npx prisma migrate deploy`.
3. Перезапустите сервис.
4. Не запускайте `npm run seed` на рабочей базе без необходимости: он пересоздаёт контент и очищает учебный прогресс.
