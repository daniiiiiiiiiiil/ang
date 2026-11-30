# Резервное копирование и восстановление

## 1. Полный дамп PostgreSQL

```bash
# из корня проекта, при наличии pg_dump в PATH или PG_BIN
npm run backup
```

Скрипт создаёт `backups/english-platform-YYYY-MM-DDTHH-MM-SS.dump` в формате custom.

Если `pg_dump` не найден:

```powershell
$env:PG_BIN="C:\Postgresql\bin"
npm run backup
```

Или вручную:

```bash
pg_dump "$DATABASE_URL" --format=custom --file backup.dump
```

Для Docker:

```bash
docker compose exec -T db pg_dump -U english -d english_platform --format=custom > backup.dump
```

## 2. Восстановление

```bash
pg_restore --clean --if-exists --no-owner --dbname "$DATABASE_URL" backup.dump
```

Для Docker:

```bash
docker compose exec -T db pg_restore -U english -d english_platform --clean --if-exists --no-owner < backup.dump
```

После восстановления:

```bash
npx prisma migrate deploy
node scripts/ensure-seed.js
```

`ensure-seed` загрузит контент только если таблица курсов пуста, поэтому не перезапишет существующий прогресс.

## 3. Что важно сохранять

1. **PostgreSQL** — пользователи, прогресс, ответы, записи метаданных, тесты.
2. **`storage/recordings/`** — аудиозаписи пользователя. В Docker это volume `recordings`; на Render/аналогах нужен внешний bucket.
3. **`.env`** — секреты (храните отдельно, не в Git).
4. **`prisma/content/`** — исходный учебный контент; он воспроизводим, но полезен как резерв.

## 4. Регулярность

- После каждого крупного изменения контента — дамп.
- Перед миграцией — дамп.
- Для личного обучения достаточно 1 раза в неделю + перед обновлениями.
- Проверяйте восстановление на отдельной БД минимум раз в месяц.

## 5. Проверка дампа

```bash
pg_restore --list backup.dump | head
```

Дамп должен содержать таблицы `users`, `courses`, `lessons`, `vocabulary_words`, `test_attempts`.

## 6. Neon / облачные БД

У Neon есть история и восстановление на уровне проекта (зависит от тарифа). Дополнительно делайте `pg_dump`:

```bash
pg_dump "$DATABASE_URL" --format=custom --file neon-backup.dump
```

Не полагайтесь только на встроенные snapshots: они могут иметь ограниченный срок хранения.
