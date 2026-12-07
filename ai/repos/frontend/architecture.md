# Memories Frontend Architecture

## Routing/rendering
Next.js App Router (`app/` directory, không có `pages/`) cho cả `admin-web` và `public-web`. Đa số `page.tsx` là server component thuần (không có `'use client'`); chỉ 9 file dùng `'use client'` toàn repo — `app/providers.tsx`, `app/error.tsx`, trang login của cả 2 app, `auth-guard.tsx`/`dashboard-nav.tsx` (admin-web), trang `profile` (public-web) — tức chỉ những nơi thật sự cần context/hook/`useRouter` mới là client component. Không có `middleware.ts` ở app nào — bảo vệ route (redirect khi chưa đăng nhập) làm ở client qua `AuthGuard` component, không qua Next middleware.

## State/data fetching
TanStack Query (`@tanstack/react-query ^5.51.23`) đã cấu hình đầy đủ: `packages/query/src/query-client.ts` (`createQueryClient()` — staleTime 30s, retry 1, `refetchOnWindowFocus:false`) + `packages/query/src/query-provider.tsx` (`QueryProvider`), cả 2 app đều wrap qua `app/providers.tsx`. Có sẵn convention query-key (`packages/query/src/query-key-factory.ts`: `createQueryKeyFactory(domain)` → `all()/lists()/list(params)/details()/detail(id)`). HIỆN TẠI chưa có page nào thật sự gọi `useQuery`/`useMutation` — toàn bộ hạ tầng đã lắp nhưng chưa có consumer thật (mọi trang dashboard/commerce đều là stub tĩnh). Không dùng thư viện state khác (không có zustand/redux/jotai); auth state là React context thuần (`packages/auth/src/auth-provider.tsx`, dùng `useSyncExternalStore`).

## Component boundaries
`admin-web` và `public-web` không import lẫn nhau (xác nhận bằng grep — 0 kết quả); cả 2 chỉ import từ package `@memories/*` dùng chung hoặc từ `./app`/`./components` nội bộ của chính mình. Ranh giới này hiện là RÀNG BUỘC CẤU TRÚC (npm workspaces + `transpilePackages` trong `next.config.js`), KHÔNG có ESLint rule nào (không có `eslint-plugin-boundaries`/`no-restricted-imports`) enforce tự động — chỉ có `import/order` (warn) và `import/no-cycle` (error) trong `packages/eslint-config`.

## Auth/permission UI
Trang login thật, hoạt động đầy đủ ở cả 2 app (`app/(auth)/login/page.tsx`), dùng `react-hook-form` + `zodResolver(loginSchema)`. Access token CHỈ giữ trong bộ nhớ (`packages/auth/src/token-store.ts`'s `TokenStore` — 1 field của class, không ghi localStorage/sessionStorage — mất khi refresh trang, đúng chủ đích theo AC #46); refresh token là HttpOnly cookie, lấy lại access token qua `POST /auth/refresh` (`credentials:'include'`, `packages/auth/src/token-provider.ts`) — `AuthProvider` tự gọi lại endpoint này khi mount để rehydrate sau khi refresh trang. Kiểm tra quyền qua `hasPermission`/`hasAnyPermission` (`packages/auth/src/permissions.ts`), dùng để lọc menu (`dashboard-nav.tsx`) và bảo vệ toàn bộ layout `(dashboard)` qua `AuthGuard` (redirect về `/login` nếu chưa đăng nhập) — chỉ có ở `admin-web`, `public-web` chưa có tương đương.

## Quyết định không được phá vỡ
- Access token không bao giờ được ghi vào `localStorage`/`sessionStorage` (chỉ giữ in-memory qua `TokenStore`).
- `admin-web`/`public-web` chỉ giao tiếp qua `packages/*` dùng chung, không import chéo source nội bộ của nhau.
- Component UI dùng chung đặt tại `packages/ui`, style/token dùng chung đặt tại `packages/design-system` — không tự ý tạo token màu/spacing riêng trong từng app.
- Type/contract gọi API lấy từ `packages/api-client/src/generated/schema.d.ts` (sinh tự động từ `openapi-typescript` đọc `openapi.json` của backend) — không tự khai type response tay khi đã có type generated tương ứng.

## Ghi chú: timeline undo/redo của editor (snapshot array, functional update)

`apps/public-web/components/editor/use-card-editor.ts` (MEMORIES-0010) giữ toàn bộ lịch sử trong MỘT state `HistoryTimeline = { entries: State[]; index: number; coalesce }` và chỉ cập nhật qua functional `setTimeline(current => ...)`.

1. **Mọi lệnh tính trên state mới nhất.** Không đọc `history`/`historyIndex` từ closure lúc render: một callback async (vd. FileReader khi thay ảnh) hoặc hai lệnh trong cùng batch sẽ ghi đè các chỉnh sửa xen giữa. Lệnh async nhắm theo id ổn định (`replaceElementContent(pageId, elementId, …)`) và từ chối khi đích đã bị xóa.
2. **Selection/trang đang xem không tạo history entry.** `selectElement`/`setActivePageIndex` thay `entries[index]` tại chỗ.
3. **Lệnh bị từ chối hoặc không đổi gì là no-op thật.** Updater trả về đúng `current` (phần tử khóa, id không tồn tại, patch không đổi, z-order ở biên) thì timeline giữ nguyên, nhánh redo còn nguyên.
4. **Gộp cử chỉ bằng lineage token, không bằng số index.** `coalesce = {id, group, time}` chỉ được đặt bởi `updateElement` vừa push entry đỉnh; undo/redo và mọi commit khác xóa nó. So khớp theo `historyIndex` là sai: sau undo, index có thể trùng lại và lần sửa nhanh kế tiếp sẽ ghi vào entry cũ, giữ và phát lại nhánh redo đã bỏ.
5. **`unsaved`/autosave theo dõi đúng field nội dung** (`cardName`/`pages`/`music`) bằng `useEffect`, không gắn vào commit.

Kiểm thử phần phụ thuộc thời gian bằng `renderHook`/`act` + `vi.useFakeTimers()` — xem `apps/public-web/test/use-card-editor.spec.ts`.

## Ghi chú: effect reset-step trong dialog nhiều bước (wizard)

Một dialog nhiều bước thường có effect `if (open) { setStep(1); ... }` để reset về bước 1 mỗi khi dialog mở lại. NẾU effect đó phụ thuộc (dependency array) vào một prop mà chính bước sau của wizard ghi ngược lại (vd. bước xác nhận tên gọi `onConfirmName(name)` rồi prop `cardName` của component cha đổi), thì effect sẽ chạy LẠI ngay sau khi xác nhận — reset `step` về 1 — khiến người dùng không bao giờ rời được bước đó (apps/public-web/components/editor/editor-finish-dialog.tsx, MEMORIES-0010, bắt được nhờ test tích hợp đi hết 4 bước).

Khắc phục: effect reset chỉ nên phụ thuộc vào tín hiệu đóng/mở thật sự (`open`), không phụ thuộc dữ liệu mà chính wizard có thể ghi ngược lại giữa chừng. Đọc giá trị khởi tạo (vd. tên hiện tại) qua một `ref` cập nhật mỗi render thay vì đưa thẳng vào dependency array:

```ts
const cardNameRef = React.useRef(cardName);
cardNameRef.current = cardName;
React.useEffect(() => {
  if (open) { setStep(1); setData(d => ({...d, name: cardNameRef.current})); }
}, [open]); // không phụ thuộc cardName
```

### `card-document.ts`'s `shape`/color/URL catalogs must be updated in two places

`packages/editor-core/src/card-document.ts`'s `isCanonicalCardDocument` is the single source of truth for whether an untrusted persisted (or otherwise externally-sourced) `CanonicalCardDocument` is safe to cast into live renderer state (consumed by `apps/public-web/lib/editor/draft-storage.ts`'s `loadCardDraft`). Beyond primitive-type/enum checks, it also enforces: renderer-safe numeric ranges for every geometry/style field (positive width/height/fontSize/lineHeight; bounded x/y/rotation/letterSpacing/borderRadius — generous ceilings, not tight product limits, just enough to stop NaN-adjacent-but-technically-finite or astronomically large values from reaching layout/canvas-export math); a per-element-type `shape` enum (`SHAPE_IDS_BY_TYPE`) — only `shape`/`frame`/`event` elements may set `shape`, each validated against its own catalog (`SHAPE_DECORATION_IDS`, `FRAME_SHAPE_IDS`, `EVENT_SHAPE_IDS`); and safe-URL (`data:`/`blob:`/`http(s):`/relative-path only) plus safe-color (`hex`/`rgb()`/`hsl()`/short-keyword) patterns for `content` (image/frame/qr) and `background.src`/`color`/`color2`.

The 3 shape catalogs are a deliberate, hardcoded duplication of `apps/public-web/lib/editor/decorations.ts` (`SHAPE_GLYPHS`, `FRAME_PRESETS`) and `apps/public-web/lib/editor/event-block.ts` (`EVENT_LAYOUT_PRESETS`) — `packages/editor-core` has zero dependency on `apps/public-web` today (it is meant to stay a standalone, renderer-agnostic contract package), so importing the app's real catalogs was rejected in favor of documenting the duplication instead. Adding a new decoration shape, frame preset, or event layout in the app *must* also add its id to the matching catalog in `card-document.ts`, or a document using it will be rejected by `isCanonicalCardDocument` as unsupported (a real, non-obvious source of a future 'my new shape got silently dropped from a restored draft' bug if missed).

## Ghi chú: chỉ lưu bản nháp khi nó khôi phục được

`apps/public-web/lib/editor/draft-storage.ts` (MEMORIES-0010): `persistCardDraft` chạy `isCanonicalCardDocument(JSON.parse(serialized))`, đúng validator mà `loadCardDraft` dùng, trước `localStorage.setItem`. Nếu không hợp lệ thì ném `DraftValidationError`, không ghi gì, nên bản nháp bền vững trước đó còn nguyên và UI báo `error` thay vì `saved`. Như vậy trạng thái `saved` luôn có nghĩa là bản vừa ghi khôi phục được.

Input số (vd. cỡ chữ) không bind thẳng `Number(event.target.value)` vào document: ô trống thành `0`. Giữ text tạm trong state cục bộ, chỉ commit giá trị hữu hạn trong khoảng hỗ trợ, và trả về giá trị document khi blur.

## Ghi chú: export canvas phải dùng chung spec render với DOM và tải font theo ký tự

- `FontFaceSet.load(font)` không truyền text chỉ tải face có `unicode-range` chứa dấu cách. `next/font` tách mỗi family thành nhiều face (latin, vietnamese…), nên chữ có dấu tiếng Việt vẫn có thể vẽ bằng font fallback. Luôn gọi `load(font, text)` và `check(font, text)` với đúng các ký tự sẽ vẽ (`exportFontSpecs` trong `apps/public-web/lib/editor/export-image.ts`), cho cả text, khối sự kiện, placeholder và watermark.
- Không hard-code tên font trần (`"Be Vietnam Pro"`) trong canvas: dùng family sinh bởi next/font (`cardFontFamily`).
- Thông số hiển thị dùng chung một nguồn: `lib/editor/decorations.ts` (`shapeGlyphPlacement` = SVG `xMidYMid meet`, stroke, dash) và `lib/editor/event-block.ts` (font, cỡ chữ, line-height, padding, border). Canvas phải mô phỏng `white-space: pre-line` (ngắt theo từ, không dùng `fillText` maxWidth để ép chữ) và baseline theo half-leading của CSS.

## Cập nhật (MEMORIES-0011): `public-web` đã có consumer TanStack Query thật

Câu "chưa có page nào thật sự gọi `useQuery`" ở mục State/data fetching (và trong `api-client-rules.md`) đã lỗi thời với `public-web`:
- Hook query có type nằm ở `apps/public-web/lib/queries/` (`use-card-templates.ts`, `use-products.ts`, `use-catalog-terms.ts`, key ở `query-keys.ts`). Hook lấy `ApiClient` qua `useApiClient()` (`lib/api/api-client-context.tsx`), dựng client có type từ `@memories/api-client` (`createCardTemplateApi`, …), chuẩn hóa params (sort mảng id, `compact`) trước khi làm query key, truyền `signal` để hủy request và dùng `placeholderData: keepPreviousData`.
- DTO API được map sang type UI bằng `lib/api/map-card-template.ts` / `lib/api/map-product.ts`. Component gọi `.map(mapX)` trên `query.data.items`, không tự đọc field DTO.
- Consumer hiện có: `components/card-templates/card-catalog.tsx`, `components/gift-products/gift-catalog.tsx`, `components/home/templates-teaser.tsx`, `components/home/gifts-teaser.tsx` (trang chủ gọi `sortBy: 'popular', page: 1, pageSize: 6`).
- Tính năng mới cần đọc dữ liệu public phải dùng lại các hook/mapper này (hoặc thêm hook cùng pattern vào `lib/queries/`). Không gọi `fetch` trực tiếp trong component, không tạo data layer song song. Mock trong `lib/mock/` chỉ còn dùng cho test/dev, component production không import.

## Ghi chú: `ShopProvider.addProductToCart` chặn sản phẩm không bán được

`mapProduct` trả `price: item.variant?.price ?? null` và `inStock: item.variant !== null`, nên sản phẩm API không có variant sẽ không có giá. `apps/public-web/lib/store/shop-store.tsx`'s `addProductToCart` return sớm khi `!product.inStock || product.price === null`, để mọi consumer (trang chủ, catalog, quick-view) không thể tạo dòng giỏ hàng `0₫`. UI vẫn phải disable nút và hiển thị "Hết hàng"/"Đang cập nhật giá", nhưng invariant nằm ở store và không được gỡ. Định danh trong cart/favorite luôn là id canonical từ API.
