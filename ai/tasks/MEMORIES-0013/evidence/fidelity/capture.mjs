/*
 * UI fidelity evidence of /chuyen-de-nho: prototype vs the production build on the real seeded API.
 * Usage: node capture.mjs <playwright-core dir> <prototype html> <app base url>
 * Writes reference/*.png, actual/*.png, measurements.json and ../fidelity-matrix.json.
 * Exits 1 when an entry exceeds its threshold or a negative control is not rejected.
 *
 * Each image is the full viewport width by the height of one section, with reduced motion. Areas that
 * are mostly background are cropped to their content instead, or a blank image would pass. The site
 * header, footer and bottom navigation are left out: the task replaces the prototype's own.
 * An entry passes only if its score and height difference are within the limits and a blank image
 * of the same area is rejected.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { SURFACES, TEXT, VERSION, blank, grid, score } from './tool/section-diff.mjs';

const [pwDir, prototype, baseUrl] = process.argv.slice(2);
const { chromium } = createRequire(import.meta.url)(pwDir);
const here = path.dirname(fileURLToPath(import.meta.url));
const evidence = path.dirname(here);
const THRESHOLD = 0.25;
const MAX_HEIGHT_DIFFERENCE = 0.2;
const ROUTE = `${baseUrl}/chuyen-de-nho`;
/** Areas that hold only text and controls on one background. */
const TEXT_STATES = ['category-tabs', 'quote', 'cta', 'empty'];
const profileOf = (state) => (TEXT_STATES.includes(state) ? TEXT : SURFACES);
const VIEWPORTS = [[375, 812], [768, 1024], [1440, 900]];
for (const dir of ['reference', 'actual']) fs.mkdirSync(path.join(here, dir), { recursive: true });

const SECTIONS = {
  hero: 'Những câu chuyện nhỏ cho những điều bạn muốn giữ lại',
  featured: 'Một câu chuyện đáng dành vài phút',
  needs: 'Bạn đang muốn nói điều gì?',
  list: 'Chuyện mới để đọc',
  wishes: 'Khi bạn biết mình muốn nói gì, nhưng chưa biết bắt đầu thế nào',
  'customer-stories': 'Những điều đã được giữ lại',
  diy: 'Một điều bạn có thể tự làm cuối tuần này',
  guides: /dễ hơn bạn nghĩ/,
  newsletter: 'Thỉnh thoảng, chúng tôi gửi một điều đáng nhớ',
  cta: 'Có một người bạn đang nghĩ đến khi đọc những dòng này?',
};
const section = (page, name) =>
  page.locator('main section').filter({ has: page.getByRole('heading', { name: SECTIONS[name] }) });
const list = (page) => section(page, 'list');
const search = (page) => page.getByRole('searchbox');

/**
 * Screenshots the area from the top of `from` to the bottom of `to`: the full viewport width, or only
 * the elements' own width with `tight`. `head` ends the area that many pixels below the top of `to`.
 */
async function shoot(page, file, { from, to = from, tight = false, head }) {
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  // The site's fixed bottom navigation would cover part of a full-page screenshot.
  await page.addStyleTag({ content: 'nav[aria-label="Điều hướng dưới"] { display: none !important; }' });
  const [first, last] = [await from.boundingBox(), await to.boundingBox()];
  const viewport = page.viewportSize().width;
  const left = tight ? Math.max(0, Math.min(first.x, last.x)) : 0;
  const right = tight ? Math.min(viewport, Math.max(first.x + first.width, last.x + last.width)) : viewport;
  const bottom = last.y + (head ?? last.height);
  const clip = { x: left, y: first.y, width: right - left, height: bottom - first.y };
  await page.screenshot({ path: file, fullPage: true, clip, animations: 'disabled' });
}

async function open(browser, width, height, url) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
  context.setDefaultTimeout(8000);
  const page = await context.newPage();
  await page.goto(url);
  await list(page).getByRole('article').nth(6).waitFor();
  await section(page, 'wishes').waitFor();
  await page.evaluate(() => document.fonts.ready);
  return page;
}

const pick = (page, name) => page.getByRole('button', { name }).first().click();
const errorPanel = (page) => page.getByRole('alert').filter({ hasText: 'Không tải được' });
const count = (page, text) => list(page).getByText(text, { exact: true }).waitFor();

/**
 * The prototype never passes its loadMore() to the template, so its button does nothing. Calling the
 * method on the component renders the loading and loaded states it designed.
 */
async function loadMore(page, side) {
  if (side === 'actual') return pick(page, 'Xem thêm câu chuyện');
  return page.evaluate(() => {
    const root = document.querySelector('#chuyen-moi');
    let fiber = root[Object.keys(root).find((key) => key.startsWith('__reactFiber'))];
    while (typeof fiber.stateNode?.logic?.loadMore !== 'function') fiber = fiber.return;
    fiber.stateNode.logic.loadMore();
  });
}

/** state -> steps run on a fresh page of either side, and the area to compare. */
const STATES = {
  'need-filter': {
    run: async (page) => {
      await pick(page, /^Nói lời cảm ơn/);
      await count(page, '2 câu chuyện');
    },
    area: (page) => ({ from: section(page, 'needs'), to: list(page) }),
  },
  'category-filter': {
    run: async (page) => {
      await page.getByText('Làm quà', { exact: true }).first().click();
      await count(page, '3 câu chuyện');
    },
    area: (page) => ({ from: list(page) }),
  },
  'search-suggestions': {
    run: async (page) => {
      await search(page).click();
      await page.getByText('Nhiều người đang tìm').waitFor();
      await page.waitForTimeout(300);
    },
    // The section title, search box and open panel, down to the end of the first card row.
    area: (page) => ({ from: list(page).getByRole('heading', { level: 2 }), to: list(page).getByRole('article').first() }),
  },
  empty: {
    run: async (page) => {
      await search(page).fill('khong co bai nao nhu vay');
      await page.getByText('Chưa tìm thấy câu chuyện phù hợp').waitFor();
    },
    // The message and its button. The frame around them is the site's shared EmptyState (dashed, with
    // an illustration), and the prototype leaves the gaps of its empty card rows above the panel.
    area: (page) => ({
      from: list(page).getByRole('heading', { name: 'Chưa tìm thấy câu chuyện phù hợp' }),
      to: page.getByRole('button', { name: 'Xem tất cả bài viết' }),
      tight: true,
    }),
  },
  'loading-more': {
    run: async (page, side) => {
      if (side === 'reference') {
        // Keep the prototype's 650 ms fake load pending.
        await page.evaluate(() => {
          const real = window.setTimeout;
          window.setTimeout = (fn, ms, ...rest) => (ms === 650 ? 0 : real(fn, ms, ...rest));
        });
      } else {
        await page.route(/content\/articles.*page=3/, () => undefined);
      }
      await loadMore(page, side);
      await page.waitForTimeout(300);
    },
    // The three placeholder cards.
    area: (page, side) => {
      const cards = side === 'reference' ? page.locator('[style*="lm-pulse"]') : page.getByRole('status', { name: 'Đang tải thêm câu chuyện' }).locator('> div');
      return { from: cards.first(), to: cards.last(), tight: true };
    },
  },
  'all-loaded': {
    run: async (page, side) => {
      await loadMore(page, side);
      await list(page).getByRole('article').nth(11).waitFor();
      await page.waitForTimeout(300);
    },
    area: (page) => ({ from: list(page) }),
  },
  saved: {
    run: async (page) => {
      await list(page).getByRole('button', { name: /^Lưu bài viết/ }).first().click();
      await list(page).getByRole('button', { name: /^Bỏ lưu bài viết/ }).waitFor();
    },
    area: (page) => ({ from: list(page).getByRole('article').first() }),
  },
  'newsletter-invalid': {
    run: async (page) => {
      await section(page, 'newsletter').getByRole('textbox').fill('sai@dia-chi');
      await section(page, 'newsletter').getByRole('button').click();
      await page.getByText('Địa chỉ email chưa đúng.').waitFor();
    },
    area: (page) => ({ from: section(page, 'newsletter') }),
  },
  // The panel, heading and start of the notice. The rest of the notice is left out: the task forbids
  // the prototype's "Cảm ơn bạn…" confirmation, so the honest text is different and longer.
  'newsletter-submitted': {
    run: async (page) => {
      await section(page, 'newsletter').getByRole('textbox').fill('ten@example.com');
      await section(page, 'newsletter').getByRole('button').click();
      await section(page, 'newsletter').getByRole('textbox').waitFor({ state: 'detached' });
    },
    area: (page) => ({
      from: section(page, 'newsletter'),
      to: section(page, 'newsletter').getByRole('status'),
      head: 40,
    }),
  },
  // The prototype has no API and so no error design. The reference is the same state of the site's
  // existing /mau-thiep list, whose panel this page must match.
  error: {
    run: async (page, side) => {
      if (side === 'actual') {
        await page.route('**/content/articles**', (route) => route.abort());
        await page.goto(ROUTE);
      } else {
        await page.route('**/card-templates**', (route) => route.abort());
        await page.goto(`${baseUrl}/mau-thiep`);
      }
      await errorPanel(page).waitFor();
      await page.evaluate(() => document.fonts.ready);
    },
    area: (page) => ({ from: errorPanel(page), tight: true }),
  },
};

const sides = { reference: pathToFileURL(prototype).href, actual: ROUTE };

async function captureDefault(page, file) {
  for (const name of Object.keys(SECTIONS).filter((key) => key !== 'cta')) {
    await shoot(page, file(name), { from: section(page, name) });
  }
  const cta = section(page, 'cta');
  await shoot(page, file('cta'), { from: cta.getByRole('heading'), to: cta.getByRole('link').first(), tight: true });
  const quote = page.locator('main').getByText('“Có những thứ ta giữ');
  await shoot(page, file('quote'), { from: quote, to: page.getByText('13 · 08 · 2026').last(), tight: true });
  const tabs = page.getByLabel('Danh mục nội dung').locator('button');
  await shoot(page, file('category-tabs'), { from: tabs.first(), to: tabs.last(), tight: true });
}

const browser = await chromium.launch();
const browserVersion = browser.version();
const jobs = [];
for (const viewport of VIEWPORTS) {
  for (const [side, url] of Object.entries(sides)) {
    for (const state of ['default', ...Object.keys(STATES)]) jobs.push({ viewport, side, url, state });
  }
}
const errors = [];
async function worker() {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { viewport: [width, height], side, url, state } = job;
    const file = (name) => path.join(here, side, `${name}-${width}x${height}.png`);
    let page;
    try {
      page = await open(browser, width, height, url);
      if (state === 'default') await captureDefault(page, file);
      else {
        await STATES[state].run(page, side);
        await shoot(page, file(state), STATES[state].area(page, side));
      }
    } catch (error) {
      errors.push(`${side} ${state} ${width}x${height}: ${error.message}`);
    }
    await page?.context().close();
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
await browser.close();
if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exit(2);
}

const sha256 = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const states = ['hero', 'category-tabs', ...Object.keys(SECTIONS).slice(1), 'quote', ...Object.keys(STATES)];
const entries = [];
const measurements = [];
for (const [width, height] of VIEWPORTS) {
  const viewport = `${width}x${height}`;
  for (const state of states) {
    const files = ['reference', 'actual'].map((side) => path.join(here, side, `${state}-${viewport}.png`));
    const profile = profileOf(state);
    const [reference, actual] = files.map((file) => grid(fs.readFileSync(file), profile));
    const value = score(reference, actual);
    const heightDifference = Math.round((Math.abs(actual.height - reference.height) / reference.height) * 1000) / 1000;
    const missingContent = score(reference, blank(reference));
    const passed = value <= THRESHOLD && heightDifference <= MAX_HEIGHT_DIFFERENCE && missingContent > THRESHOLD;
    measurements.push({ passed, profile: profile.name, viewport, state, score: value, heightDifference, referenceHeight: reference.height, actualHeight: actual.height, blankControl: missingContent });
    entries.push({
      route: '/chuyen-de-nho',
      viewport,
      state,
      status: passed ? 'passed' : 'failed',
      reference: path.relative(evidence, files[0]),
      reference_sha256: sha256(files[0]),
      actual: path.relative(evidence, files[1]),
      actual_sha256: sha256(files[1]),
      comparison: {
        tool: 'fidelity/capture.mjs + fidelity/tool/section-diff.mjs#score',
        tool_version: VERSION,
        algorithm: `averaged-colour grid ${profile.columns}x${profile.rows} (${profile.name} profile), per-channel tolerance ${profile.tolerance}; score = mismatched cells / all cells (lower is better); area height may differ by at most ${MAX_HEIGHT_DIFFERENCE * 100}% and a blank area must score above the threshold; area cropping per state: see fidelity/capture.mjs`,
        threshold: THRESHOLD,
        score: value,
      },
    });
  }
}
for (const m of measurements) {
  console.log(`${m.passed ? 'PASS' : 'FAIL'} [${m.viewport}] ${m.state}: score=${m.score} height ${m.referenceHeight}->${m.actualHeight} (${m.heightDifference}) blank-control=${m.blankControl}`);
}
// The tablet layouts that this comparison found wrong; it must keep rejecting them.
const rejected = ['featured-768x1024', 'diy-768x1024'].map((name) => {
  const [reference, wrong] = ['reference', 'before-fix'].map((dir) => grid(fs.readFileSync(path.join(here, dir, `${name}.png`)), SURFACES));
  return { name, score: score(reference, wrong) };
});
const controlsHold = rejected.every((control) => control.score > THRESHOLD);
console.log(`${controlsHold ? 'PASS' : 'FAIL'} wrong tablet layouts rejected: ${JSON.stringify(rejected)}`);
fs.writeFileSync(path.join(here, 'measurements.json'), `${JSON.stringify({ browser: `Chromium ${browserVersion}`, threshold: THRESHOLD, maxHeightDifference: MAX_HEIGHT_DIFFERENCE, rejectedControls: rejected, measurements }, null, 1)}\n`);
fs.writeFileSync(path.join(evidence, 'fidelity-matrix.json'), `${JSON.stringify({ entries }, null, 1)}\n`);
const failed = entries.filter((entry) => entry.status !== 'passed').length;
console.log(`entries=${entries.length} failed=${failed}`);
process.exit(failed || !controlsHold ? 1 : 0);
