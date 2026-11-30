import 'dotenv/config';
import pg from 'pg';

const connectionString = process.env.DATABASE_URL;

if (!connectionString || connectionString.includes('CHANGE_ME')) {
  console.error('Укажите корректный DATABASE_URL в файле .env.');
  process.exit(1);
}

const client = new pg.Client({ connectionString, connectionTimeoutMillis: 4000 });
try {
  await client.connect();
  const result = await client.query('select current_database() as db, current_user as usr');
  console.log(`PostgreSQL подключён: база «${result.rows[0].db}», пользователь «${result.rows[0].usr}».`);
} catch (error) {
  console.error('\nНе удалось подключиться к PostgreSQL.');
  console.error(`Причина: ${error.message}`);
  console.error('\nПроверьте, что служба PostgreSQL запущена, порт указан верно,');
  console.error('а база english_platform создана и параметры DATABASE_URL в .env корректны.');
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
