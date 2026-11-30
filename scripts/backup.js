import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'backups');
fs.mkdirSync(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const target = path.join(OUT, `english-platform-${stamp}.dump`);

const candidates = [
  process.env.PG_BIN ? path.join(process.env.PG_BIN, process.platform === 'win32' ? 'pg_dump.exe' : 'pg_dump') : null,
  process.platform === 'win32' ? 'C:\\Postgresql\\bin\\pg_dump.exe' : null,
  process.platform === 'win32' ? 'C:\\Program Files\\PostgreSQL\\18\\bin\\pg_dump.exe' : null,
  'pg_dump',
].filter(Boolean);

let binary = null;
for (const candidate of candidates) {
  if (candidate.includes(path.sep)) {
    if (fs.existsSync(candidate)) { binary = candidate; break; }
  } else {
    const check = spawnSync(candidate, ['--version'], { encoding: 'utf8' });
    if (check.status === 0) { binary = candidate; break; }
  }
}
if (!binary) {
  console.error('pg_dump не найден. Укажите PG_BIN или сделайте дамп через Docker.');
  process.exit(1);
}

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL не задан. Проверьте .env.');
  process.exit(1);
}
const databaseUrl = new URL(process.env.DATABASE_URL);
databaseUrl.searchParams.delete('schema');
const result = spawnSync(binary, [databaseUrl.toString(), '--format=custom', '--file', target], {
  stdio: 'inherit',
  env: process.env,
});
if (result.status !== 0) {
  fs.rmSync(target, { force: true });
  process.exit(result.status || 1);
}
console.log(`Резервная копия: ${target}`);
