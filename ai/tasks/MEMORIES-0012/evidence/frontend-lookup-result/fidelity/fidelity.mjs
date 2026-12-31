/*
 * Fidelity comparison for slice frontend-lookup-result (AC8): the prototype
 * docs/prototype/Tra-cuu-don.dc.html vs the implemented /tra-cuu-don-hang at 375x812 and 1440x900,
 * for the idle lookup area and the result block of each seed order.
 * Usage: node fidelity.mjs <playwright-core dir> <prototype html> [baseUrl] [apiOrigin] [allowedOrigin]
 * When the app is served from an origin the backend CORS allowlist does not include (e.g. the
 * standalone production build on :3101), API calls are relayed by Playwright to the real backend
 * with the allowed Origin header and answered with matching CORS headers; data stays real.
 * Writes reference/*.png, actual/*.png and ../../fidelity-matrix.json (durable evidence path).
 */
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { compareScreenshots, IMAGE_DIFF_VERSION, GRID_COLUMNS, GRID_ROWS, CHANNEL_TOLERANCE } from './tool/image-diff.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const [pwDir, prototype, baseUrl = 'http://localhost:3100', apiOrigin = 'http://localhost:3000', allowedOrigin = 'http://localhost:3100'] = process.argv.slice(2);
const appOrigin = new URL(baseUrl).origin;
// Optional API_TARGET env (e.g. http://localhost:3002): relay API calls to a backend instance on
// another port (same request path, allowed Origin), e.g. when the default API port is occupied.
const apiTarget = process.env.API_TARGET ? new URL(process.env.API_TARGET).origin : null;
async function relayApi(context) {
  if (appOrigin === allowedOrigin && !apiTarget) return;
  const cors = {
    'access-control-allow-origin': appOrigin,
    'access-control-allow-credentials': 'true',
    'access-control-allow-headers': 'content-type, authorization, x-request-id, x-csrf-token',
    'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  };
  await context.route(`${apiOrigin}/**`, async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const url = apiTarget ? route.request().url().replace(apiOrigin, apiTarget) : undefined;
    const response = await route.fetch({ url, headers: { ...route.request().headers(), origin: allowedOrigin } });
    return route.fulfill({ response, headers: { ...response.headers(), ...cors } });
  });
}
const { chromium } = createRequire(import.meta.url)(pwDir);
const THRESHOLD = 0.25;
const ORDERS = [
  ['payment', 'LM240815A7F2', '0901234567'],
  ['shipping', 'LM240902B1C8', 'minh@example.com'],
  ['design', 'LM240910D4E3', '0912345678'],
  ['delivered', 'LM240820C3K1', '0987654321'],
];
const VIEWPORTS = [[375, 812], [1440, 900]];
const evidenceDir = path.resolve(here, '../..');
const sha = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
for (const dir of ['reference', 'actual']) fs.mkdirSync(path.join(here, dir), { recursive: true });

const lookupTimes = [];
async function throttle() {
  for (;;) {
    const now = Date.now();
    while (lookupTimes.length && now - lookupTimes[0] > 61000) lookupTimes.shift();
    if (lookupTimes.length < 8) break;
    await new Promise((r) => setTimeout(r, 61000 - (now - lookupTimes[0]) + 50));
  }
  lookupTimes.push(Date.now());
}

async function submit(page, code, contact) {
  await page.getByLabel('Mã đơn hàng').fill(code);
  await page.getByLabel(/Số điện thoại hoặc email/).first().fill(contact);
  await page.getByRole('button', { name: 'Tra cứu đơn' }).click();
}

const browser = await chromium.launch({ args: ['--disable-gpu'] });
const entries = [];
for (const [width, height] of VIEWPORTS) {
  const viewport = `${width}x${height}`;
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
  context.setDefaultTimeout(120000);
  await relayApi(context);
  // Separate contexts so neither page is a throttled background tab.
  const refContext = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
  refContext.setDefaultTimeout(120000);
  const ref = await refContext.newPage();
  const act = await context.newPage();
  const shots = [];

  // Idle: the hero + lookup slip section.
  await ref.goto(pathToFileURL(prototype).href, { waitUntil: 'networkidle' });
  await act.goto(`${baseUrl}/tra-cuu-don-hang`, { waitUntil: 'networkidle' });
  shots.push(['idle', ref.locator('#tra-cuu > section').first(), act.locator('section[aria-labelledby="order-lookup-heading"]')]);
  await captureAll(shots.splice(0));

  for (const [key, code, contact] of ORDERS) {
    await ref.goto(pathToFileURL(prototype).href, { waitUntil: 'networkidle' });
    await submit(ref, code, contact);
    const refResult = ref.locator('#ket-qua-tra-cuu');
    await refResult.waitFor({ state: 'visible' });
    await ref.waitForTimeout(1500);
    await throttle();
    await act.goto(`${baseUrl}/tra-cuu-don-hang`, { waitUntil: 'networkidle' });
    await submit(act, code, contact);
    const actResult = act.locator('section[aria-labelledby="order-result-heading"]');
    await actResult.waitFor({ state: 'visible' });
    await act.waitForTimeout(1500);
    await captureAll([[`result-${key}`, refResult, actResult]]);
  }
  await context.close();
  await refContext.close();

  async function captureAll(list) {
    for (const [state, refLocator, actLocator] of list) {
      const name = `${state}-${viewport}.png`;
      const reference = path.join(here, 'reference', name);
      const actual = path.join(here, 'actual', name);
      await refLocator.screenshot({ path: reference, animations: 'disabled' });
      await actLocator.screenshot({ path: actual, animations: 'disabled' });
      const result = compareScreenshots(fs.readFileSync(reference), fs.readFileSync(actual));
      const score = Math.round((1 - result.matchRatio) * 1000) / 1000;
      console.log(viewport, state, 'score', score, 'ref', result.referenceSize, 'act', result.actualSize);
      entries.push({
        route: '/tra-cuu-don-hang',
        viewport,
        state,
        status: score <= THRESHOLD ? 'passed' : 'failed',
        reference: path.relative(evidenceDir, reference),
        reference_sha256: sha(reference),
        actual: path.relative(evidenceDir, actual),
        actual_sha256: sha(actual),
        comparison: {
          tool: 'ai/tasks/MEMORIES-0012/evidence/frontend-lookup-result/fidelity/tool/image-diff.mjs#compareScreenshots',
          tool_version: IMAGE_DIFF_VERSION,
          algorithm: `coarse-region-color-grid ${GRID_COLUMNS}x${GRID_ROWS}, per-channel tolerance ${CHANNEL_TOLERANCE}; element screenshots (prototype first #tra-cuu section / #ket-qua-tra-cuu vs implementation section), reducedMotion=reduce; score = mismatched blocks / compared blocks (lower is better)`,
          threshold: THRESHOLD,
          score,
        },
      });
    }
  }
}
await browser.close();
fs.writeFileSync(path.join(evidenceDir, 'fidelity-matrix.json'), JSON.stringify({ entries }, null, 2) + '\n');
const failed = entries.filter((e) => e.status !== 'passed').length;
console.log(`entries=${entries.length} failed=${failed}`);
process.exit(failed ? 1 : 0);
