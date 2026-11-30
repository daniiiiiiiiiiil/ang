import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:3000';
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = 'tests/screenshots';
fs.mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });

const errors = [];
page.on('pageerror', (error) => errors.push(`PAGEERROR: ${error.message}`));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(`CONSOLE: ${message.text()}`);
});

async function login(email, password) {
  await page.goto(`${BASE}/login.html`, { waitUntil: 'networkidle2' });
  await page.type('#email', email);
  await page.type('#password', password);
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 20000 }).catch(() => {}),
    page.click('#login-form button[type="submit"]'),
  ]);
  await new Promise((resolve) => setTimeout(resolve, 1800));
  console.log('After login:', page.url());
}

async function visit(path, name, wait = 1800) {
  errors.length = 0;
  await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle2', timeout: 30000 }).catch((error) => errors.push(`NAV: ${error.message}`));
  await new Promise((resolve) => setTimeout(resolve, wait));
  const text = await page.evaluate(() => document.body.innerText.slice(0, 200));
  const title = await page.title();
  console.log(`\n== ${path} == ${title}`);
  console.log(`text: ${text.replace(/\s+/g, ' ').slice(0, 160)}`);
  if (errors.length) console.log(errors.join('\n'));
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });
}

await login('test@example.com', 'Test12345!');
await visit('/pages/dashboard.html', 'dashboard', 2200);
await visit('/pages/course.html', 'course');
await visit('/pages/grammar.html', 'grammar');
await visit('/pages/vocabulary.html', 'vocabulary', 2200);
await visit('/pages/vocabulary.html?tab=review', 'review', 2200);
await visit('/pages/videos.html', 'videos');
await visit('/pages/listening.html', 'listening');
await visit('/pages/reading.html', 'reading');
await visit('/pages/speaking.html', 'speaking');
await visit('/pages/writing.html', 'writing');
await visit('/pages/tests.html', 'tests');
await visit('/pages/statistics.html', 'statistics', 2600);
await visit('/pages/achievements.html', 'achievements');
await visit('/pages/weak-spots.html', 'weak-spots');
await visit('/pages/profile.html', 'profile');
await visit('/pages/lesson.html?slug=alphabet-spelling', 'lesson', 2200);
await visit('/pages/practice.html?id=alphabet-spelling-multiple-choice', 'practice', 2200);

// Mobile dashboard
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
await visit('/pages/dashboard.html', 'dashboard-mobile', 2200);
await page.setViewport({ width: 1440, height: 1000 });

// Admin
await page.evaluate(() => fetch('/api/auth/logout', { method: 'POST' }));
await login('admin@english.local', 'Admin12345!');
await visit('/pages/admin.html', 'admin', 2600);

await browser.close();
console.log('\nDONE');
