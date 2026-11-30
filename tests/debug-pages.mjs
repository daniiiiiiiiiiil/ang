import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
page.on('response', (response) => {
  if (response.status() === 404) console.log('404', response.url());
});
page.on('pageerror', (error) => console.log('PAGEERROR', error.message, error.stack));
page.on('console', (message) => { if (message.type() === 'error') console.log('CONSOLE', message.text()); });
await page.goto('http://127.0.0.1:3000/login.html', { waitUntil: 'networkidle2' });
await page.type('#email', 'test@example.com');
await page.type('#password', 'Test12345!');
await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), page.click('#login-form button[type="submit"]')]);
for (const path of ['/pages/weak-spots.html', '/pages/lesson.html?slug=alphabet-spelling']) {
  console.log('\nNAV', path);
  await page.goto(`http://127.0.0.1:3000${path}`, { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise((resolve) => setTimeout(resolve, 2000));
  console.log('BODY', await page.evaluate(() => document.body.innerHTML.slice(0, 500)));
  console.log('TEXT', await page.evaluate(() => document.body.innerText.slice(0, 300)));
}
await browser.close();
