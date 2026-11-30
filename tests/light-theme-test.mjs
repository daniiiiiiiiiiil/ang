import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 1000 });
await page.evaluateOnNewDocument(() => localStorage.setItem('theme', 'light'));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text()); });

await page.goto('http://127.0.0.1:3000/', { waitUntil: 'networkidle2' });
await page.screenshot({ path: 'tests/screenshots/landing-light.png', fullPage: false });
await page.goto('http://127.0.0.1:3000/login.html', { waitUntil: 'networkidle2' });
await page.screenshot({ path: 'tests/screenshots/login-light.png', fullPage: false });
await page.type('#email', 'test@example.com');
await page.type('#password', 'Test12345!');
await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), page.click('#login-form button[type="submit"]')]);
await new Promise((r) => setTimeout(r, 2000));
await page.screenshot({ path: 'tests/screenshots/dashboard-light.png', fullPage: false });
console.log('theme', await page.evaluate(() => document.documentElement.dataset.theme));
console.log('errors', errors.length ? errors : 'none');
await browser.close();
