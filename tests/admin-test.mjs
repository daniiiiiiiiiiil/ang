import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 1000 });
const errors = [];
page.on('pageerror', (e) => errors.push(`PAGEERROR ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(`CONSOLE ${m.text()}`); });
page.on('dialog', (dialog) => dialog.accept());

await page.goto('http://127.0.0.1:3000/login.html', { waitUntil: 'networkidle2' });
await page.type('#email', 'admin@english.local');
await page.type('#password', 'Admin12345!');
await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), page.click('#login-form button[type="submit"]')]);
await page.goto('http://127.0.0.1:3000/pages/admin.html', { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 1500));
console.log('admin h1', await page.$eval('h1', (n) => n.innerText));

await page.select('#admin-resource', 'vocabulary-categories');
await new Promise((r) => setTimeout(r, 1200));
await page.click('#admin-create');
await new Promise((r) => setTimeout(r, 500));
const payload = JSON.stringify({ slug: 'smoke-test-cat', title: 'Smoke Test', titleRu: 'Смоук-тест', description: 'temporary', icon: 'test-tube', order: 999 }, null, 2);
await page.$eval('#admin-json', (el, value) => { el.value = value; }, payload);
await page.click('#admin-save');
await new Promise((r) => setTimeout(r, 1800));
console.log('created visible', await page.evaluate(() => document.body.innerText.includes('Смоук-тест')));

const deleted = await page.evaluate(() => {
  const rows = [...document.querySelectorAll('#admin-panel tbody tr')];
  const row = rows.find((item) => item.innerText.includes('smoke-test-cat'));
  if (!row) return false;
  row.querySelector('[data-delete]')?.click();
  return true;
});
await new Promise((r) => setTimeout(r, 1500));
console.log('delete clicked', deleted);
console.log('still visible', await page.evaluate(() => document.body.innerText.includes('Смоук-тест')));
console.log('errors', errors.length ? errors : 'none');
await browser.close();
