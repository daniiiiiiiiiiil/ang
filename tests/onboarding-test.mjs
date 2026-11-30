import puppeteer from 'puppeteer-core';

const BASE = 'http://127.0.0.1:3000';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 1000 });
const errors = [];
page.on('pageerror', (error) => errors.push(`PAGEERROR ${error.message}`));
page.on('console', (message) => { if (message.type() === 'error' && !message.text().includes('favicon')) errors.push(`CONSOLE ${message.text()}`); });

const email = `onboard-${Date.now()}@example.com`;
await page.goto(`${BASE}/register.html`, { waitUntil: 'networkidle2' });
await page.type('#name', 'Новый Ученик');
await page.type('#email', email);
await page.type('#password', 'Password123!');
await page.type('#confirm', 'Password123!');
await page.click('#terms');
await Promise.all([
  page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 20000 }).catch(() => {}),
  page.click('#register-form button[type="submit"]'),
]);
await new Promise((resolve) => setTimeout(resolve, 1800));
console.log('after register:', page.url());
if (!page.url().includes('onboarding')) {
  await page.goto(`${BASE}/onboarding.html`, { waitUntil: 'networkidle2' });
}
await page.click('#start-diagnostic');
await new Promise((resolve) => setTimeout(resolve, 1800));
console.log('quiz loaded:', Boolean(await page.$('#quiz-submit, #quiz-next')));
for (let i = 0; i < 32; i += 1) {
  const choice = await page.$('.choice-item');
  if (choice) await choice.click();
  else {
    const input = await page.$('#text-answer');
    if (input) await input.type('test');
  }
  const submit = await page.$('#quiz-submit');
  if (submit) {
    await submit.click();
    break;
  }
  const next = await page.$('#quiz-next');
  if (!next) break;
  await next.click();
  await new Promise((resolve) => setTimeout(resolve, 60));
}
await new Promise((resolve) => setTimeout(resolve, 2500));
console.log('result:', await page.$eval('.quiz-result', (node) => node.innerText.slice(0, 200)).catch(() => 'NO RESULT'));
console.log('plan:', await page.$eval('.onboarding-result-extra', (node) => node.innerText.slice(0, 220)).catch(() => 'NO PLAN'));
console.log('dashboard link:', await page.$eval('.onboarding-result-extra a', (node) => node.getAttribute('href')).catch(() => 'NO LINK'));
await page.screenshot({ path: 'tests/screenshots/onboarding-result.png', fullPage: false });
console.log('ERRORS', errors.length ? errors.join('\n') : 'none');
await browser.close();
