// Baseline-only diagnostic: run against a dist built from b804213, not the fixed build.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  try {
    const file = await readFile(resolve('dist', path.includes('.') ? '.' + path : 'index.html'));
    res.setHeader('Content-Type', ({ '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png' })[extname(path)] || 'text/html');
    res.end(file);
  } catch { res.writeHead(404).end(); }
});
await new Promise(r => server.listen(4179, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
try {
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:4179/local-library');
  await page.getByRole('button', { name: 'Prepare offline launch', exact: true }).click();
  await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.getRegistration('/'))?.active));
  await page.getByRole('button', { name: 'Prepare offline launch', exact: true }).click();
  await page.getByText('Offline app files installed.', { exact: false }).waitFor();
  console.log('Before eviction:', await page.locator('[aria-label="Offline launch setup"]').innerText());
  await page.evaluate(async () => { for (const key of await caches.keys()) await caches.delete(key); });
  await page.getByRole('button', { name: 'Prepare offline launch', exact: true }).click();
  await page.getByText('Offline app files installed.', { exact: false }).waitFor();
  console.log('After eviction:', await page.locator('[aria-label="Offline launch setup"]').innerText());
  console.log('Cache keys:', await page.evaluate(() => caches.keys()));
  const manifest = await page.evaluate(() => fetch('/manifest.json').then(r => r.json()));
  console.log('Installed entry:', manifest.start_url);
  const entry = await browser.newPage(); await entry.goto('http://127.0.0.1:4179' + manifest.start_url);
  console.log('Entry shows local library:', await entry.getByRole('heading', { name: 'Lucent local song library' }).count());
} finally { await browser.close(); server.close(); }
