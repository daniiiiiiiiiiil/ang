import { spawnSync } from 'node:child_process';

const validation = spawnSync(process.execPath, ['scripts/validate-content.js'], { stdio: 'inherit' });
if (validation.status !== 0) process.exit(validation.status || 1);
console.log('\nИмпорт курса: запускаем seed...');
const seed = spawnSync(process.execPath, ['prisma/seed.js'], { stdio: 'inherit' });
process.exit(seed.status || 0);
