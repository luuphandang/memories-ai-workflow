# Memories Frontend Testing

- Framework: Vitest `^2.0.5` (KHÔNG dùng Jest) + React Testing Library (`@testing-library/react`/`jest-dom`/`user-event`); cấu hình riêng từng app (`apps/{admin-web,public-web}/vitest.config.ts`, môi trường `jsdom`, `globals: true`, setup file `test/setup.ts`).
- Unit/component/e2e boundary: chỉ có unit/component test (`*.spec.ts`/`*.spec.tsx`) đặt tại `test/` của từng app/package — 16 file thật trong toàn repo (2 ở app, 14 ở packages). CHƯA có E2E nào (không có Playwright hay công cụ E2E nào được cấu hình — xác nhận không có `playwright.config.*` và không package nào khai `playwright`).
- API mocking: chưa thấy thư viện mock request chuyên dụng (không có MSW hay tương đương) — test hiện tại mock trực tiếp qua Vitest (`vi.fn()`/module mock) ở boundary hàm/class (ví dụ `http-client.spec.ts`, `media-client.spec.ts`).
- Query/selector policy: dùng Testing Library (`render`, `screen`, `userEvent`) theo convention mặc định của thư viện (query theo role/label/text) — chưa có quy tắc riêng của dự án ngoài việc dùng Testing Library.
- Accessibility/visual test: chưa triển khai (không có axe/jest-axe, không có visual regression/Chromatic/Percy nào trong dự án hiện tại).
- Test bắt buộc cho tính năng: `[BỔ SUNG THEO TÍNH NĂNG]`

## Ghi chú: capture full-page cho trang có scroll-reveal (`.reveal` / `Reveal`)

Các trang dùng pattern scroll-reveal của prototype (`.reveal` + `IntersectionObserver`, xem `prototype/*/*.html`) hoặc component `apps/public-web/components/common/reveal.tsx` (`Reveal`) sẽ giữ phần tử ở `opacity:0` cho tới khi `IntersectionObserver` báo phần tử đã vào viewport. Khi capture screenshot full-page bằng headless Chrome CDP (`Page.captureScreenshot` với `captureBeyondViewport:true`, clip height = `document.scrollHeight`) mà KHÔNG cuộn trang, `IntersectionObserver` root vẫn chỉ là viewport đã set (vd. 900px cao) — mọi phần tử `.reveal`/`Reveal` nằm dưới đó sẽ không bao giờ intersect, nên ảnh chụp full-height vẫn có nội dung/section bị trống (blank band) dù chiều cao ảnh đúng bằng toàn bộ trang.

Cách khắc phục đã kiểm chứng (không cần sửa source): trước khi `Page.navigate`, gọi CDP `Emulation.setEmulatedMedia({features: [{name: 'prefers-reduced-motion', value: 'reduce'}]})`. Cả prototype (`@media (prefers-reduced-motion:reduce){.reveal{opacity:1;transform:none}}`) lẫn `Reveal` (tắt hẳn `IntersectionObserver`, không bao giờ áp class `opacity-0`) đã coi `prefers-reduced-motion: reduce` là fallback hiển thị ngay lập tức — đây là hành vi có sẵn, không phải hack riêng cho capture. Kỹ thuật này cho ảnh cùng-viewport, không cần cuộn, và tái lập được (xem `ai/tasks/MEMORIES-0009/evidence/fidelity-matrix.json` method_notes cho ví dụ đầy đủ).

## Ghi chú: mock `next/font/google` trong Vitest

Các hàm loader của `next/font/google` (vd. `Lora(...)`, `Be_Vietnam_Pro(...)`) chỉ hoạt động qua transform SWC/webpack riêng của Next khi chạy `next dev`/`next build`; Vitest không chạy pipeline đó. Gọi trực tiếp các hàm này trong bất kỳ module nào mà một test import tới (kể cả gián tiếp, ví dụ `app/fonts.ts`) sẽ throw `"<TênFont> is not a function"` ngay khi import.

Khắc phục tại `apps/public-web/test/setup.ts` (áp dụng cho mọi spec của app, vì nhiều component/lib có thể dùng chung một font loader) bằng `vi.mock('next/font/google', factory)`. Factory dùng `Proxy` để không phải liệt kê tên từng font, nhưng CẦN cả hai trap sau, không chỉ `get`:

```ts
vi.mock('next/font/google', () => {
  const stubFont = () => ({ className: 'font-stub', variable: '--font-stub' });
  return new Proxy({}, {
    get: (_t, prop) => (prop === 'then' || typeof prop === 'symbol' ? undefined : stubFont),
    has: () => true,
  });
});
```

- `get` PHẢI loại trừ `then` (và mọi symbol key): nếu `get` trả về hàm cho MỌI property (kể cả `then`), module namespace bị mock sẽ trông giống một thenable đối với `await import(...)`/module-interop — `await` sẽ gọi `mod.then(resolve, reject)` và treo vĩnh viễn vì `stubFont` không bao giờ gọi `resolve`. Lỗi này không throw, không timeout theo assertion nào cả — toàn bộ `vitest run` treo quá thời gian chờ, chỉ phát hiện được qua tiến trình `vitest`/worker vẫn còn sống sau khi lệnh đã bị coi là quá hạn.
- `has` PHẢI luôn trả `true`: Vitest kiểm tra `prop in mockedModule` cho từng named import (vd. `Lora`) trước khi resolve; một `Proxy` bọc `target = {}` mà không có `has` trap sẽ fallback về `Reflect.has({}, prop)` (luôn `false`), khiến Vitest báo lỗi `No "Lora" export is defined on the "next/font/google" mock` dù `get` đã đúng.

## Ghi chú: mock `window.matchMedia` trong Vitest/jsdom

jsdom định nghĩa `window.matchMedia` như một hàm thật (`typeof` check pass), nhưng gọi hàm đó trả về `undefined` thay vì một `MediaQueryList` thật. Một guard `typeof window.matchMedia !== 'function'` KHÔNG đủ — code vẫn đọc `.matches` trên `undefined` và throw.

Khắc phục cần cả hai phần:

1. Code sản xuất tự vệ với GIÁ TRỊ TRẢ VỀ, không chỉ sự tồn tại của hàm: `const mq = window.matchMedia(q); if (!mq) return;` trước khi đọc `mq.matches`/gọi `mq.addEventListener`.
2. `apps/public-web/test/setup.ts` LUÔN ghi đè `window.matchMedia` bằng fake thật (không bọc trong `typeof !== 'function'`, vì điều kiện đó luôn false ở đây):

```ts
window.matchMedia = vi.fn().mockImplementation((query: string) => ({
  matches: false, media: query, onchange: null,
  addEventListener: vi.fn(), removeEventListener: vi.fn(),
  addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn(),
}));
```

Một test cần mô phỏng breakpoint cụ thể nên ghi đè cục bộ `window.matchMedia` (khớp đúng chuỗi query) rồi khôi phục về fake mặc định ở `afterEach` — xem `mockViewportTier()` trong `apps/public-web/test/editor-view.spec.tsx`.

## Ghi chú: capture CDP/headless Chrome nhiều lần trên cùng origin phải dọn storage cả TRƯỚC lẫn SAU mỗi lần chụp

`localStorage` dùng chung theo origin giữa mọi tab. Một script chụp nhiều state (`ai/tasks/.../capture-fidelity.mjs`-style) thường mở một tab mới cho mỗi state qua `/json/new`, thao tác, chụp `Page.captureScreenshot`, rồi chỉ đóng `WebSocket` CDP của nó. Đóng WebSocket KHÔNG đóng tab — trang vẫn chạy nền, timer JS (vd. autosave debounce) vẫn có thể tự bắn và ghi `localStorage` SAU KHI ảnh chụp 'sạch' (không draft) đã lưu xong, khiến lần chụp KẾ TIẾP trên cùng origin đọc phải state đã bị 'nhiễm'.

Khắc phục cần cả hai phần, không phần nào đủ một mình:

1. Mỗi phiên chụp `window.localStorage.clear()` rồi `Page.reload` (không chỉ `evaluate` một lần) TRƯỚC khi thao tác/chụp, để chắc chắn app khởi động từ storage rỗng.
2. Mỗi phiên chụp cũng `window.localStorage.clear()` một lần nữa NGAY TRƯỚC KHI đóng — `await evaluate(...)` xong rồi mới đóng `WebSocket` và gọi `fetch(`${endpoint}/json/close/${targetId}`)` để đóng thật sự cái tab, không chỉ ngắt kết nối debug. Bước 2 đảm bảo dù timer của phiên NÀY còn treo đến sát lúc đóng, nó không để lại gì cho phiên SAU phải dọn hộ.

Dấu hiệu nhận biết lỗi này: hai lần chụp cùng một 'trạng thái sạch' (vd. dialog onboarding lúc chưa có draft) cho kết quả khác nhau giữa các lần chạy, hoặc một bên (thường là bên chạy sau trong cùng script) luôn cho thấy dữ liệu còn sót từ bên chạy trước.

## Ghi chú: không chạy `next dev` và `next build` đồng thời trên cùng app

`next dev` và `next build` cùng ghi vào một thư mục `.next` theo mặc định (không tách riêng theo mode). Nếu một `next dev` đang chạy nền (vd. để phục vụ một script capture CDP/headless Chrome) và phiên đang chạy `npm run build` cho cùng app đó, hai tiến trình ghi đè lẫn nhau vào cùng `.next`, làm hỏng build theo cách rất khó nhận ra ngay: trang mất hết CSS (chỉ còn style mặc định của trình duyệt), một số route trả 500 với lỗi kiểu `Cannot find module './522.js'`, và hành vi runtime có thể trông giống một lỗi ứng dụng thật (vd. một dialog không hiện, một giá trị mặc định sai) chứ không giống lỗi build.

Khắc phục: luôn dừng `next dev` trước khi chạy `next build` cho cùng app, xóa `.next` nếu nghi ngờ đã bị hỏng, rồi khởi động lại tiến trình cần dùng. Không chạy hai lệnh này song song cho cùng một app trong cùng một phiên làm việc.

Dấu hiệu nhận biết: một trang trước đó render đúng bỗng mất toàn bộ CSS hoặc một hành vi mặc định thay đổi không rõ lý do ngay sau khi `next build` chạy trong lúc `next dev` vẫn còn sống — kiểm tra log của `next dev` để thấy lỗi `MODULE_NOT_FOUND`/`Cannot find module` trước khi nghi ngờ code ứng dụng.

## Ghi chú: sample điểm ảnh live-vs-export/reference phải tránh chrome chọn phần tử và vùng chồng lấn khác renderer

Khi so khớp màu điểm ảnh giữa một ảnh chụp DOM/CSS trực tiếp (CDP `Page.captureScreenshot`) và một ảnh export canvas (hoặc reference prototype), hai nguồn nhiễu thật nhưng dễ nhầm thành lỗi sản phẩm:

1. **Selection chrome**: nếu phần tử đang lấy mẫu vẫn đang được chọn (`selected` state) khi chụp ảnh live, viền ring/handle resize/rotate (chỉ tồn tại trong DOM, không bao giờ được vẽ vào export) có thể phủ đúng điểm ảnh đang lấy mẫu, khiến live và export lệch nhau dù logic export hoàn toàn đúng. Khắc phục: dispatch `Escape` (hoặc tương đương bỏ chọn) ngay trước khi chụp ảnh live, không chỉ trước khi export.
2. **Vùng chồng lấn khác renderer**: nhiều phần tử mới thêm đều mặc định cùng vị trí (giữa canvas theo kích thước của chính nó, `createCardElement`), nên chồng lên nhau cho tới khi bị di chuyển. Nếu điểm lấy mẫu của một phần tử (vd. ảnh có opacity) rơi vào vùng một phần tử KHÁC vẽ bằng renderer khác (vd. canvas `fillText` cho export vs DOM text cho live) đang đè lên qua `globalAlpha`/opacity, sự khác biệt anti-aliasing giữa hai pipeline render text là có thật và không liên quan gì tới đúng/sai của thuộc tính đang kiểm tra (opacity/flip/rotate). Khắc phục: chọn điểm lấy mẫu tránh hẳn bounding box của mọi phần tử khác, không chỉ dựa vào thứ tự z-order lý thuyết.

### CDP-scripted blur-commit fields need `focusout`, not `blur`

A form field whose value only applies on blur (e.g. a hex color text input with `onBlur={commit}`) cannot be committed from a CDP/headless-Chrome automation script by dispatching a native `blur` event, even with `new Event('blur', { bubbles: true })`. Native `blur` events never bubble regardless of that flag — bubbling only applies to how listeners *attached elsewhere in the tree* would receive the event, but React 17+ does not attach a `blur` listener at all. It implements its synthetic `onFocus`/`onBlur` via a single delegated listener for the native `focusin`/`focusout` events (which do bubble), attached once at the root. A script that dispatches `blur` therefore has no listener to reach; the component's `onBlur` handler simply never fires, and the value silently never commits — with no error, making this easy to misattribute to the field lookup or the value-setting step instead.

Dispatch `input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))` instead. Also dispatch it as a separate script round trip after the `input` event that updates the field's local draft state, not back-to-back in one synchronous script block — the commit handler reads that draft state, and dispatching both events synchronously can race React's state flush from the first one.

### CDP-scripted pointer drags need stepped `mouseMoved` events, not one big jump

A CDP script that presses at a point and dispatches a single `Input.dispatchMouseEvent` `mouseMoved` straight to the target (then releases) can silently under-report the resulting drag delta on some layouts, even though the exact same press/single-jump/release sequence works reliably elsewhere (e.g. a desktop viewport). This was found in `.ai/validation/high-zoom-smoke.mjs`: a tablet-viewport drag performed during a second zoom-level pass on the same tab (a fresh element added, nudged into position, then dragged) measured a 16px x-delta against an expected 30px — with the y-delta correct — while the identical math on desktop always matched exactly. Reproducing the same sequence with several intermediate `mouseMoved` positions between press and release (a real drag gesture's continuous pointer-move stream) resolved it on every viewport tested, including the one that had failed.

The conclusion: never dispatch a CDP pointer drag as press -> one `mouseMoved` at the final target -> release. Step the move into several intermediate positions (a `performPointerDrag(from, to, { steps = 6 })` helper that linearly interpolates and dispatches once per step with a short `sleep` between each) instead. This is now the standard drag/resize helper in `high-zoom-smoke.mjs` and should be reused by any future browser-automation script (`.ai/validation/*.mjs`) that performs a pointer drag or resize gesture, not just a click.

## Ghi chú: fidelity matrix phải đúng schema khóa

`ai/skills/review-frontend-ui-fidelity/scripts/check_fidelity_matrix.py` dùng `ai/schemas/fidelity-matrix.schema.json` với `additionalProperties: false`: chỉ có `entries[]` gồm `route`, `viewport`, `state`, `status`, `reference`, `actual`, `reference_sha256`, `actual_sha256`, `comparison {tool, tool_version, algorithm, threshold, score}`. `score` thấp hơn là tốt hơn, nên một tỉ lệ khớp phải đổi thành tỉ lệ lệch (`1 - matchRatio`). Ghi chú, diagnostics và diff chi tiết để ở một file riêng (MEMORIES-0010: `.ai/validation/fidelity-measurements.json`).

Delivery gate chạy `--require-all-passed` trên `ai/tasks/<task>/evidence/fidelity-matrix.json`, với root là thư mục của matrix: phải copy ảnh vào đó (vd. `evidence/fidelity/`) và ghi path tương đối. Schema không có trạng thái `waived`; một waiver do người duyệt chỉ áp cho các cell được nêu tên, bằng cách dùng điểm lệch đã được chấp nhận của cell đó làm `threshold`. Mọi cell khác giữ ngưỡng mặc định.

## Ghi chú: fidelity cần kiểm tra hình học, không chỉ lưới màu

So sánh lưới màu thô (24x16 block, ngưỡng theo kênh) không phát hiện được trang giấy trắng bị thu nhỏ hoặc lệch trên nền workspace nhạt. `capture-fidelity.mjs` (MEMORIES-0010) ghi `getBoundingClientRect()` của trang đang vẽ ở cả reference (`.lm-page`) và app (`[role=group][aria-label^="Trang thiệp"]`), rồi `lib/canvas-composition.mjs` đánh fail cell tablet/desktop lệch quá 12px ở x, y, width hoặc height. `fidelity-checker-negatives.mjs` phải chứng minh layout cũ bị từ chối. Trong browser smoke, chờ toast tự đóng trước khi chụp ảnh live vì toast nổi trên vùng canvas.

## Ghi chú: test component dùng TanStack Query qua provider thật (MEMORIES-0011)

- `apps/public-web/test/utils/render-with-providers.tsx` dựng `QueryClient` (retry false) + `ApiClientProvider` (baseUrl `http://localhost/api/v1/`) + `ShopProvider`, và trả về `{ ...renderResult, queryClient }`. Test refetch nền gọi `queryClient.invalidateQueries({ queryKey })` bằng key từ `lib/queries/query-keys.ts`, không mock hook.
- Mock mạng bằng `vi.stubGlobal('fetch', vi.fn(...))` có responder theo path (`/card-templates`, `/products`). Assert params thật qua URL của các call (`sortBy`, `page`, `pageSize`) và đếm request theo path để chứng minh retry chỉ gọi đúng endpoint lỗi. Dùng responder kiểu deferred để giữ request ở trạng thái pending (skeleton/updating).
- Cleanup chỉ `vi.unstubAllGlobals()` (hoặc unstub riêng `fetch`), KHÔNG dùng `vi.restoreAllMocks()`/reset toàn cục, vì như vậy sẽ xóa luôn fake `matchMedia` của `test/setup.ts`.
- Mỗi chuỗi trạng thái (pending → lỗi → retry rỗng → có dữ liệu) nên viết thành `it.each` chạy cho cả hai teaser để tránh lệch hành vi giữa các section.
