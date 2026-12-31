/*
 * Browser smoke of the /chuyen-de-nho content-sections slice (saved articles, sections, newsletter,
 * CTAs, responsive) against the production build and the real seeded API.
 * Usage: node smoke.mjs <playwright-core dir> <baseUrl>
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [pwDir, baseUrl] = process.argv.slice(2);
const { chromium } = createRequire(import.meta.url)(pwDir);
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), 'browser');
const ROUTE = `${baseUrl}/chuyen-de-nho`;
const KEY = 'memories-saved-stories';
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
  // Includes React hydration warnings/errors; anonymous visitors always get 401 from /auth/refresh.
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.location().url.endsWith('/auth/refresh')) problems.push(message.text());
  });
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const region = (name) => page.getByRole('region', { name });
  const shot = (locator, name) => locator.screenshot({ path: path.join(out, `${name}-${tag}.png`) });
  const stored = () => page.evaluate((key) => window.localStorage.getItem(key), KEY);

  await page.goto(ROUTE);
  const list = region('Chuyện mới để đọc');
  await list.getByRole('article').nth(6).waitFor();
  const wishes = region(/^Khi bạn biết mình muốn nói gì/);
  await wishes.waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(out, `page-${tag}.png`), fullPage: true });
  check('no horizontal overflow', (await overflow()) <= 0, true);
  check('level-2 sections', await page.locator('main h2').count(), 9);
  check('wishes', await wishes.getByRole('article').count(), 8);
  check('customer stories', await region('Những điều đã được giữ lại').getByRole('article').count(), 3);
  const guides = region('Dùng MEMORIES dễ hơn bạn nghĩ');
  check('guides', await guides.getByRole('article').count(), 4);
  check('prototype brand absent', (await page.locator('body').innerText()).includes('LUUMORY'), false);
  check('controls hidden behind opacity', await page.locator('main .opacity-0').count(), 0);

  const first = list.getByRole('article').first();
  const title = await first.getByRole('heading').innerText();
  await first.getByRole('button', { name: `Lưu bài viết ${title}` }).click();
  const toast = page.getByRole('region', { name: /Notifications/ }).getByRole('listitem');
  await toast.waitFor();
  check('save toast', (await toast.innerText()).includes('Đã lưu để đọc lại sau.'), true);
  const nav = page.getByRole('navigation', { name: 'Điều hướng dưới' });
  if (await nav.isVisible()) {
    const [toastBox, navBox] = [await toast.boundingBox(), await nav.boundingBox()];
    check('toast clears the bottom nav', toastBox.y + toastBox.height <= navBox.y, true);
  }
  await page.screenshot({ path: path.join(out, `saved-${tag}.png`) });
  check('stored slugs', JSON.parse(await stored()).length, 1);
  await page.reload();
  const saved = list.getByRole('button', { name: `Bỏ lưu bài viết ${title}` });
  await saved.waitFor();
  check('saved after reload', await saved.getAttribute('aria-pressed'), 'true');
  await saved.click();
  await toast.waitFor();
  check('unsave toast', (await toast.innerText()).includes('Đã bỏ khỏi danh sách đã lưu.'), true);
  check('storage after unsave', await stored(), '[]');

  await toast.waitFor({ state: 'detached' }); // it would cover the newsletter screenshots
  const letter = region('Thỉnh thoảng, chúng tôi gửi một điều đáng nhớ');
  const email = letter.getByRole('textbox', { name: 'Email của bạn' });
  await email.fill('sai-dia-chi');
  await email.press('Enter');
  await letter.getByRole('alert').waitFor();
  check('invalid email', await letter.getByRole('alert').innerText(), 'Địa chỉ email chưa đúng. Bạn kiểm tra lại giúp nhé.');
  check('aria-invalid', await email.getAttribute('aria-invalid'), 'true');
  await shot(letter, 'newsletter-error');
  const requests = [];
  page.on('request', (request) => requests.push(request.url()));
  await email.fill('ten@example.com');
  await email.press('Enter');
  await letter.getByRole('status').waitFor();
  check('honest newsletter notice', (await letter.getByRole('status').innerText()).includes('chưa được đăng ký hay lưu lại'), true);
  check('newsletter requests', requests, []);
  check('no overflow with notice', (await overflow()) <= 0, true);
  await shot(letter, 'newsletter-notice');

  await guides.getByRole('link', { name: 'Xem tất cả hướng dẫn' }).click();
  await page.waitForURL(/chu-de=huong-dan-luumory/);
  await list.getByText(/^\d+ câu chuyện$/).waitFor();
  check('all guides link filters the list', await page.getByRole('button', { name: 'Hướng dẫn MEMORIES', exact: true }).getAttribute('aria-pressed'), 'true');

  for (const [name, target] of [['Tìm lời cho tấm thiệp của bạn', '/tao-thiep'], ['Tạo một tấm thiệp', '/tao-thiep'], ['Tìm một món quà', '/qua-ky-niem']]) {
    const href = await page.getByRole('link', { name, exact: true }).getAttribute('href');
    check(`CTA ${name}`, [href, (await context.request.get(baseUrl + href)).status()], [target, 200]);
  }
  check('page errors', problems, []);
  await context.close();

  const blocked = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
  await blocked.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } });
  });
  const blockedPage = await blocked.newPage();
  const errors = [];
  blockedPage.on('pageerror', (error) => errors.push(String(error)));
  await blockedPage.goto(ROUTE);
  await blockedPage.getByRole('button', { name: `Lưu bài viết ${title}` }).click();
  await blockedPage.getByText(/chỉ được giữ đến khi bạn rời trang/).first().waitFor();
  check('blocked storage still saves for the visit', await blockedPage.getByRole('button', { name: `Bỏ lưu bài viết ${title}` }).count(), 1);
  await blockedPage.screenshot({ path: path.join(out, `storage-blocked-${tag}.png`) });
  check('blocked storage page errors', errors, []);
  await blocked.close();

  // Without reduced motion every section must become visible while scrolling.
  const motion = await browser.newContext({ viewport: { width, height } });
  const motionPage = await motion.newPage();
  await motionPage.goto(ROUTE);
  await motionPage.getByText('Những điều đã được giữ lại').waitFor({ state: 'attached' });
  // The page grows when the list arrives, so its height is only final after that.
  await motionPage.locator('#chuyen-moi article').nth(6).waitFor({ state: 'attached' });
  const total = await motionPage.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < total; y += height / 2) {
    await motionPage.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
    await motionPage.waitForTimeout(60);
  }
  check('sections still hidden after scrolling', await motionPage.locator('main .opacity-0').count(), 0);
  await motion.close();
}

const results = await Promise.allSettled([run(1440, 900), run(768, 1024), run(375, 812)]);
await browser.close();
for (const result of results) {
  if (result.status === 'rejected') {
    failed = true;
    console.log(`FAIL ${result.reason}`);
  }
}
console.log(failed ? 'SMOKE FAILED' : 'SMOKE PASSED');
process.exit(failed ? 1 : 0);
