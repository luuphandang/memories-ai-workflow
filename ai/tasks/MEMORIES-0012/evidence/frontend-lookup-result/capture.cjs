/*
 * Browser evidence for slice frontend-lookup-result (AC6–AC8).
 * Usage: node capture.cjs <playwright-core dir> <out dir> [baseUrl]
 * Preconditions (checked, capture fails otherwise): public-web dev server on baseUrl and the task
 * backend API returning the seeded demo orders.
 */
const path = require('node:path');
const fs = require('node:fs');

const [pwDir, outDir, baseUrl = 'http://localhost:3100'] = process.argv.slice(2);
const { chromium } = require(pwDir);
// Optional API_TARGET env (e.g. http://localhost:3002): the app's API origin (API_ORIGIN, default
// http://localhost:3000) is relayed to that backend instance with the same path and Origin header.
const apiOrigin = process.env.API_ORIGIN || 'http://localhost:3000';
const apiTarget = process.env.API_TARGET ? new URL(process.env.API_TARGET).origin : null;
async function relayApi(context) {
  if (!apiTarget) return;
  await context.route(`${apiOrigin}/**`, async (route) => {
    const response = await route.fetch({ url: route.request().url().replace(apiOrigin, apiTarget) });
    return route.fulfill({ response });
  });
}

const ORDERS = [
  { key: 'payment', code: 'LM240815A7F2', contact: '0901234567', headline: 'Món quà của bạn đang được hoàn thiện' },
  { key: 'shipping', code: 'LM240902B1C8', contact: 'minh@example.com', headline: 'Món quà đang trên đường đến người nhận' },
  { key: 'design', code: 'LM240910D4E3', contact: '0912345678', headline: 'Bản thiết kế đang chờ bạn xác nhận' },
  { key: 'delivered', code: 'LM240820C3K1', contact: '0987654321', headline: 'Món quà đã đến tay người nhận' },
];
const VIEWPORTS = [
  { name: 'mobile-375', width: 375, height: 812 },
  { name: 'desktop-1440', width: 1440, height: 900 },
];

async function noHorizontalOverflow(page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    ok: document.documentElement.scrollWidth <= window.innerWidth,
  }));
}

// The lookup endpoint is strictly rate limited (10/min by default): stay at 8 per 61 s.
const lookupTimes = [];
async function throttle() {
  for (;;) {
    const now = Date.now();
    while (lookupTimes.length && now - lookupTimes[0] > 61000) lookupTimes.shift();
    if (lookupTimes.length < 8) break;
    await new Promise((resolve) => setTimeout(resolve, 61000 - (now - lookupTimes[0]) + 50));
  }
  lookupTimes.push(Date.now());
}

async function lookup(page, order) {
  await throttle();
  await page.goto(`${baseUrl}/tra-cuu-don-hang`, { waitUntil: 'networkidle' });
  await page.getByLabel('Mã đơn hàng').fill(order.code);
  await page.getByLabel('Số điện thoại hoặc email').fill(order.contact);
  const response = page.waitForResponse((r) => r.url().includes('/orders/lookup'));
  await page.getByRole('button', { name: 'Tra cứu đơn' }).click();
  return (await response).status();
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ args: ['--disable-gpu'] });
  const results = { baseUrl, capturedAt: new Date().toISOString(), checks: [] };
  const record = (check) => {
    results.checks.push(check);
    if (!check.ok) console.error('FAILED', JSON.stringify(check));
  };

  for (const viewport of VIEWPORTS) {
    for (const reducedMotion of ['no-preference', 'reduce']) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        reducedMotion,
      });
      context.setDefaultTimeout(120000);
      context.setDefaultNavigationTimeout(120000);
      await relayApi(context);
      const page = await context.newPage();

      if (reducedMotion === 'no-preference') {
        await page.goto(`${baseUrl}/tra-cuu-don-hang`, { waitUntil: 'networkidle' });
        const idle = await page.getByRole('list', { name: 'Các chặng của một món quà' }).isVisible();
        const overflow = await noHorizontalOverflow(page);
        await page.screenshot({ path: path.join(outDir, `${viewport.name}-idle.png`), fullPage: true });
        record({ viewport: viewport.name, state: 'idle', ok: idle && overflow.ok, overflow });

        const nfStatus = await lookup(page, { code: 'LM000000XXXX', contact: '0900000000' });
        const nf = await page.getByRole('heading', { name: 'Chưa tìm thấy đơn hàng' }).isVisible();
        await page.screenshot({ path: path.join(outDir, `${viewport.name}-not-found.png`) });
        record({ viewport: viewport.name, state: 'not-found', status: nfStatus, ok: nfStatus === 404 && nf });
      }

      for (const order of ORDERS) {
        const status = await lookup(page, order);
        const heading = page.getByRole('heading', { level: 2, name: order.headline });
        const shown = await heading.waitFor({ state: 'visible', timeout: 10000 }).then(() => true, () => false);
        if (!shown) {
          await page.screenshot({ path: path.join(outDir, `FAILED-${viewport.name}-${reducedMotion}-${order.key}.png`) });
          record({ viewport: viewport.name, reducedMotion, order: order.key, status, state: 'result-heading', ok: false });
          continue;
        }
        const progress = await page.getByRole('progressbar', { name: 'Tiến độ đơn hàng' }).getAttribute('aria-valuenow');
        const stepperVisible = await page.getByRole('list', { name: 'Các bước của đơn hàng' }).isVisible();
        const timelineVisible = await page.getByRole('list', { name: 'Dòng thời gian đơn hàng' }).isVisible();
        const expectDesktop = viewport.width >= 1024;
        const overflow = await noHorizontalOverflow(page);
        const pingVisible = await page.locator('[aria-current="step"] .motion-safe\\:animate-ping').evaluateAll(
          (nodes) => nodes.some((node) => getComputedStyle(node).display !== 'none'),
        );
        const check = {
          viewport: viewport.name,
          reducedMotion,
          order: order.key,
          status,
          progress,
          stepperVisible,
          timelineVisible,
          overflow,
          pulseAnimationShown: pingVisible,
          ok:
            status === 200 &&
            stepperVisible === expectDesktop &&
            timelineVisible === !expectDesktop &&
            overflow.ok &&
            pingVisible === (reducedMotion === 'no-preference' && order.key !== 'delivered'),
        };

        if (reducedMotion === 'no-preference') {
          await page.screenshot({
            path: path.join(outDir, `${viewport.name}-${order.key}.png`),
            fullPage: true,
          });
          // Copy-code toast.
          await context.grantPermissions(['clipboard-read', 'clipboard-write']);
          await page.getByRole('button', { name: 'Sao chép mã đơn' }).click();
          const toastText = page.getByText(/Đã sao chép mã đơn|Không thể sao chép mã đơn/).first();
          await toastText.waitFor({ state: 'visible', timeout: 5000 });
          check.copyToastText = await toastText.textContent();
          check.copyToast = check.copyToastText === 'Đã sao chép mã đơn';
          check.clipboard = await page.evaluate(() => navigator.clipboard.readText());
          check.copyToast = check.copyToast && check.clipboard === order.code;
          // Dialog: support dialog opens, focus is inside, Escape closes and focus returns.
          const trigger = page.getByRole('button', { name: /^Nhắn với / });
          await trigger.click();
          const dialog = page.getByRole('dialog', { name: /^Nhắn với / });
          await dialog.waitFor();
          const focusInside = await dialog.evaluate((node) => node.contains(document.activeElement));
          const dialogOverflow = await noHorizontalOverflow(page);
          if (order.key === 'payment') {
            await page.screenshot({ path: path.join(outDir, `${viewport.name}-support-dialog.png`) });
          }
          await page.keyboard.press('Escape');
          await dialog.waitFor({ state: 'detached' });
          const focusReturned = await trigger.evaluate((node) => node === document.activeElement);
          check.dialog = { focusInside, focusReturned, overflow: dialogOverflow.ok };
          check.ok = check.ok && check.copyToast && focusInside && focusReturned && dialogOverflow.ok;
        }
        record(check);
      }
      await context.close();
    }
  }

  // FAQ single-open + final page overflow at 375px.
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
  context.setDefaultTimeout(120000);
  await relayApi(context);
  const page = await context.newPage();
  await page.goto(`${baseUrl}/tra-cuu-don-hang`, { waitUntil: 'networkidle' });
  const faq = page.getByRole('region', { name: 'Câu hỏi thường gặp' });
  const buttons = faq.getByRole('button');
  await buttons.nth(0).click();
  await buttons.nth(1).click();
  const expanded = await buttons.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-expanded')));
  await faq.screenshot({ path: path.join(outDir, 'mobile-375-faq.png') });
  record({ viewport: 'mobile-375', state: 'faq', expanded, ok: expanded.filter((v) => v === 'true').length === 1 && expanded[1] === 'true' });
  await context.close();

  await browser.close();
  results.passed = results.checks.every((check) => check.ok);
  fs.writeFileSync(path.join(outDir, 'browser-results.json'), JSON.stringify(results, null, 2));
  console.log(`checks=${results.checks.length} passed=${results.passed}`);
  process.exit(results.passed ? 0 : 1);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
