/*
 * Browser smoke of the /chuyen-de-nho discovery slice against the production build and real API.
 * Usage: node smoke.mjs <playwright-core dir> <baseUrl> <prototype html>
 * Runs both viewports in parallel; exits 1 when any check fails.
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const [pwDir, baseUrl, prototype] = process.argv.slice(2);
const { chromium } = createRequire(import.meta.url)(pwDir);
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), 'browser');
const ROUTE = `${baseUrl}/chuyen-de-nho`;
let failed = false;

const browser = await chromium.launch();

async function run(width, height) {
  const tag = `${width}x${height}`;
  const check = (name, actual, expected) => {
    const ok = JSON.stringify(actual) === JSON.stringify(expected);
    failed ||= !ok;
    console.log(`${ok ? 'PASS' : 'FAIL'} [${tag}] ${name}: ${JSON.stringify(actual)}${ok ? '' : ` expected ${JSON.stringify(expected)}`}`);
  };
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
  context.setDefaultTimeout(10000);
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', (error) => problems.push(String(error)));
  // Anonymous visitors get 401 from the site-wide session refresh on every page.
  page.on('response', (response) => {
    if (response.status() >= 400 && !response.url().endsWith('/auth/refresh')) {
      problems.push(`${response.status()} ${response.url()}`);
    }
  });

  const list = page.getByRole('region', { name: 'Chuyện mới để đọc' });
  const cards = list.getByRole('article');
  const query = () => Object.fromEntries(new URL(page.url()).searchParams);
  const count = async (n) => {
    await list.getByText(new RegExp(`^${n} câu chuyện$`)).waitFor();
    return cards.count();
  };
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const listTop = () => list.evaluate((el) => Math.round(el.getBoundingClientRect().top));

  await page.goto(ROUTE);
  check('initial cards of 12', await count(12), 7);
  await page.screenshot({ path: path.join(out, `page-${tag}.png`), fullPage: true });
  check('no horizontal overflow', (await overflow()) <= 0, true);
  check('tabs', await page.getByRole('group', { name: 'Danh mục nội dung' }).getByRole('button').count(), 7);
  const needs = page.getByRole('region', { name: 'Bạn đang muốn nói điều gì?' });
  check('needs', await needs.getByRole('button').count(), 8);

  await list.getByRole('button', { name: 'Xem thêm câu chuyện' }).click();
  await cards.nth(11).waitFor();
  check('cards after load more', await cards.count(), 12);
  check('load more hidden', await list.getByRole('button', { name: 'Xem thêm câu chuyện' }).count(), 0);

  await needs.getByRole('button', { name: /Nói lời cảm ơn/ }).click();
  check('need filter', await count(2), 2);
  check('need URL', query(), { 'nhu-cau': 'noi-loi-cam-on' });
  const top = await listTop();
  check('list scrolled below sticky bars', top >= 60 && top <= 200, true);
  await page.screenshot({ path: path.join(out, `need-${tag}.png`) });

  await page.getByRole('button', { name: 'Làm quà', exact: true }).click();
  check('category filter', await count(3), 3);
  check('category URL', query(), { 'chu-de': 'lam-qua' });
  await page.goBack();
  check('Back restores need', await count(2), 2);
  await list.getByRole('button', { name: /đặt lại bộ lọc/ }).click();
  check('reset', await count(12), 7);
  check('reset URL', query(), {});

  const box = page.getByRole('searchbox', { name: 'Tìm trong Chuyện để nhớ' });
  await box.click();
  const suggestions = page.getByRole('group', { name: 'Nhiều người đang tìm' });
  check('suggestions', await suggestions.getByRole('button').count(), 8);
  await page.waitForTimeout(200); // focus styles settle one frame after the click
  await page.screenshot({ path: path.join(out, `suggestions-${tag}.png`) });
  check('no overflow with suggestions', (await overflow()) <= 0, true);
  await page.keyboard.press('Escape');
  check('Escape closes suggestions', await suggestions.count(), 0);
  await box.click();
  await suggestions.getByRole('button', { name: 'Album ảnh' }).click();
  await page.waitForURL(/q=/);
  check('picked suggestion URL', query(), { q: 'Album ảnh' });
  check('picked suggestion closes list', await suggestions.count(), 0);
  await box.fill('khong co bai nao nhu vay');
  await page.getByText('Chưa tìm thấy câu chuyện phù hợp').waitFor();
  check('empty state count', await count(0), 0);
  await page.screenshot({ path: path.join(out, `empty-${tag}.png`) });
  await page.getByRole('button', { name: 'Xóa từ khóa tìm kiếm' }).click();
  check('cleared search', await count(12), 7);

  await page.getByRole('link', { name: 'Tìm ý tưởng quà' }).click();
  await page.waitForURL(/chu-de=goi-y-qua/);
  check('hero gift CTA', await count(3), 3);
  await page.waitForTimeout(300);
  const ctaTop = await listTop();
  check('hero gift CTA scrolls to list', ctaTop >= 60 && ctaTop <= 200, true);

  await page.goto(`${ROUTE}?nhu-cau=gia-dinh&q=ngoi%20nha`);
  check('shared URL with unaccented search', await count(1), 1);
  check('page errors and failed responses', problems, []);

  await context.route('**/content/articles**', (route) => route.abort());
  await page.goto(ROUTE);
  await list.getByRole('alert').waitFor({ timeout: 30000 });
  check('API failure is not shown as empty', await page.getByText('Chưa tìm thấy câu chuyện phù hợp').count(), 0);
  await list.getByRole('alert').screenshot({ path: path.join(out, `error-${tag}.png`) });
  await context.unroute('**/content/articles**');
  await list.getByRole('button', { name: 'Thử lại' }).click();
  check('retry recovers', await count(12), 7);
  await context.close();
}

async function reference(width, height) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(pathToFileURL(prototype).href);
  await page.getByText('Chuyện mới để đọc').waitFor({ timeout: 20000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(out, `prototype-${width}x${height}.png`), fullPage: true });
  await context.close();
}

const results = await Promise.allSettled([run(1440, 900), run(375, 812), reference(1440, 900), reference(375, 812)]);
await browser.close();
for (const result of results) {
  if (result.status === 'rejected') {
    failed = true;
    console.log(`FAIL ${result.reason}`);
  }
}
console.log(failed ? 'SMOKE FAILED' : 'SMOKE PASSED');
process.exit(failed ? 1 : 0);
