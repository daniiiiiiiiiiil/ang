import puppeteer from 'puppeteer-core';

const BASE = 'http://127.0.0.1:3000';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 1000 });
const errors = [];
page.on('pageerror', (error) => errors.push(`PAGEERROR ${error.message}`));
page.on('console', (message) => { if (message.type() === 'error' && !message.text().includes('favicon')) errors.push(`CONSOLE ${message.text()}`); });

async function login(email, password) {
  await page.goto(`${BASE}/login.html`, { waitUntil: 'networkidle2' });
  await page.type('#email', email);
  await page.type('#password', password);
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), page.click('#login-form button[type="submit"]')]);
  await new Promise((resolve) => setTimeout(resolve, 1000));
}

async function shot(name) {
  await page.screenshot({ path: `tests/screenshots/${name}.png`, fullPage: false });
}

await login('test@example.com', 'Test12345!');
console.log('URL', page.url());

// Lesson: theory, video, exercises modal
await page.goto(`${BASE}/pages/lesson.html?slug=alphabet-spelling`, { waitUntil: 'networkidle2' });
await new Promise((resolve) => setTimeout(resolve, 1500));
console.log('lesson h1:', await page.$eval('h1', (node) => node.innerText));
console.log('lesson theory chars:', await page.$eval('#lesson-theory', (node) => node.innerText.length).catch(() => 'NO THEORY'));
console.log('lesson iframe:', await page.$('iframe') ? 'yes' : 'no');
console.log('lesson exercises:', await page.$$eval('[data-exercise]', (nodes) => nodes.length));
await shot('lesson-fixed');
await page.click('[data-exercise]');
await new Promise((resolve) => setTimeout(resolve, 1200));
console.log('exercise modal:', await page.$eval('.modal h3', (node) => node.innerText).catch(() => 'NO MODAL'));
console.log('exercise options:', await page.$$eval('.choice-item, #text-answer', (nodes) => nodes.length));
await shot('exercise-modal');
await page.keyboard.press('Escape');

// Listening
await page.goto(`${BASE}/pages/listening.html`, { waitUntil: 'networkidle2' });
await new Promise((resolve) => setTimeout(resolve, 900));
await page.click('[data-open]');
await new Promise((resolve) => setTimeout(resolve, 1200));
console.log('listening h1:', await page.$eval('h1', (node) => node.innerText));
console.log('audio src:', await page.$eval('audio', (node) => node.getAttribute('src')).catch(() => 'none'));
const duration = await page.$eval('audio', (node) => new Promise((resolve) => { if (node.readyState >= 1) resolve(node.duration); else { node.onloadedmetadata = () => resolve(node.duration); setTimeout(() => resolve(0), 4000); } })).catch(() => 0);
console.log('audio duration:', duration);
await shot('listening-detail');

// Reading + word lookup
await page.goto(`${BASE}/pages/reading.html`, { waitUntil: 'networkidle2' });
await new Promise((resolve) => setTimeout(resolve, 900));
await page.click('[data-open]');
await new Promise((resolve) => setTimeout(resolve, 1200));
console.log('reading h1:', await page.$eval('h1', (node) => node.innerText));
await page.click('.word-clickable');
await new Promise((resolve) => setTimeout(resolve, 900));
console.log('word modal:', await page.$eval('.modal h3', (node) => node.innerText).catch(() => 'NO MODAL'));
await shot('reading-detail');
await page.keyboard.press('Escape');

// Vocabulary review
await page.goto(`${BASE}/pages/vocabulary.html?tab=review`, { waitUntil: 'networkidle2' });
await new Promise((resolve) => setTimeout(resolve, 1200));
console.log('review card:', await page.$eval('.review-word, .review-context', (node) => node.innerText).catch(() => 'NO REVIEW'));
const option = await page.$('[data-review-answer]');
if (option) {
  await option.click();
  await new Promise((resolve) => setTimeout(resolve, 1200));
  console.log('review feedback:', await page.$eval('.review-feedback', (node) => node.innerText).catch(() => 'NO FEEDBACK'));
}
await shot('review-fixed');

// Weak spots
await page.goto(`${BASE}/pages/weak-spots.html`, { waitUntil: 'networkidle2' });
await new Promise((resolve) => setTimeout(resolve, 1200));
console.log('weak h1:', await page.$eval('h1', (node) => node.innerText));
console.log('weak body chars:', await page.evaluate(() => document.getElementById('page-content').innerText.length));
await shot('weak-spots-fixed');

// Writing
await page.goto(`${BASE}/pages/writing.html`, { waitUntil: 'networkidle2' });
await new Promise((resolve) => setTimeout(resolve, 900));
await page.click('[data-open]');
await new Promise((resolve) => setTimeout(resolve, 1200));
console.log('writing h1:', await page.$eval('h1', (node) => node.innerText));
await page.type('#writing-editor', 'This is a test draft. I am learning English every day.');
await new Promise((resolve) => setTimeout(resolve, 2600));
console.log('writing status:', await page.$eval('#writing-save-status', (node) => node.innerText));
await shot('writing-detail');

// Tests
await page.goto(`${BASE}/pages/tests.html`, { waitUntil: 'networkidle2' });
await new Promise((resolve) => setTimeout(resolve, 900));
console.log('tests rows:', await page.$$eval('.test-row', (nodes) => nodes.length));
await page.click('[data-test]');
await new Promise((resolve) => setTimeout(resolve, 1200));
console.log('test quiz prompt:', await page.$eval('.quiz-prompt', (node) => node.innerText).catch(() => 'NO QUIZ'));

// Mobile dashboard
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
await page.goto(`${BASE}/pages/dashboard.html`, { waitUntil: 'networkidle2' });
await new Promise((resolve) => setTimeout(resolve, 1200));
await page.click('#menu-toggle');
await new Promise((resolve) => setTimeout(resolve, 500));
console.log('mobile sidebar:', await page.evaluate(() => document.body.classList.contains('sidebar-open')));
await shot('dashboard-mobile-open');

console.log('ERRORS', errors.length ? errors.join('\n') : 'none');
await browser.close();
