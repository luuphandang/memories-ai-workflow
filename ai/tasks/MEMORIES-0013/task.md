# MEMORIES-0013: Triển khai trang Chuyện để nhớ

## Jira

- Type: `epic`
- Parent: `-`
- Epic: `MEMORIES-0013`
- Repository triển khai: `backend`, `frontend`
- Route chính: `/chuyen-de-nho` (public-web)
- Prototype chuẩn: `worktrees/MEMORIES-0013/docs/prototype/Chuyen-de-nho.dc.html` (bản gốc: `prototype/chuyen-de-nho/Chuyen De Nho.dc.html`; `support.js` và `image-slot.js` chỉ là runtime/placeholder ảnh của prototype, không phải yêu cầu)

## Goal

Người dùng (không cần đăng nhập) có thể vào trang **Chuyện để nhớ** để khám phá bài viết gợi ý quà, gợi ý lời chúc, ý tưởng thiệp, câu chuyện khách hàng, hướng dẫn làm quà và hướng dẫn sử dụng; lọc theo chủ đề, theo “điều bạn muốn nói”, tìm kiếm, tải thêm bài, lưu bài để đọc sau, và được dẫn tới tạo thiệp/tìm quà.

Giao diện, nội dung, trạng thái và responsive của phần nội dung trang phải bám sát prototype. **Header và footer dùng lại của website hiện tại** (`SiteHeader`, `SiteFooter`, `MobileBottomNav` qua layout `(marketing)`), **không** dựng header, menu mobile, footer, bottom nav hay link “Bỏ qua đến nội dung chính” riêng của prototype. Dữ liệu bài viết đến từ API backend thật (module `content`), không đọc mảng demo cứng trong frontend production.

## Background

- Menu header (`MAIN_NAV`) và footer (`FOOTER_LINK_GROUPS`, nhóm `Khám phá`) đã có mục `Chuyện để nhớ` nhưng đang `href: '#'`, `disabled: true`; chưa có route.
- Backend có module `content` chỉ là khung rỗng (README + module class + `public-api.ts`), chưa có schema, domain hay API.
- Prototype giữ toàn bộ dữ liệu trong JavaScript: `CATS` (7 chủ đề, gồm `Tất cả`), `CAT_COLOR`, `FEATURED` (1 bài nổi bật), `ARTICLES` (12 bài), `INTENTS` (8 “điều bạn muốn nói”), `WISHES` (8 gợi ý lời chúc), `STORIES` (3 câu chuyện khách hàng), `GUIDES` (4 hướng dẫn), `SUGGESTIONS` (8 gợi ý tìm kiếm). Đây là nội dung seed ban đầu, không phải dữ liệu hard-code trong frontend production.
- Prototype chưa có trang chi tiết bài viết; mọi link bài viết trỏ tới `/chuyen-de-nho/<slug>`.

## Current system

### Backend (`worktrees/MEMORIES-0013/backend`)

- NestJS monorepo, clean architecture theo module trong `libs/modules/<module>/src/{domain,application,infrastructure,presentation}`; module mẫu đầy đủ cho public read API có lọc/tìm/phân trang: `libs/modules/product-catalog` (entity, repository port, TypeORM repository + mapper + `*.orm-entity.ts`, `ListProductsUseCase`, `ProductController` + `ListProductsQueryDto`/response DTO có Swagger, `SeedProductsUseCase`).
- Mỗi bounded context sở hữu schema Postgres riêng; migration trong `libs/platform/database/src/migrations`, mỗi schema một file `Create<Context>Schema` theo quy ước timestamp-PascalCase, tạo bằng `npm run migration:create -- <Name>` / `migration:generate` (xem `docs/guides/database-migration.md`). `synchronize` luôn tắt. Không tạo TypeORM relation xuyên bounded context.
- Seed local qua `npm run db:seed` (`apps/cli/src/commands/seed.command.ts` gọi các `Seed*UseCase`), phải idempotent.
- Prefix API `/api/v1`; response thành công trả thẳng DTO; lỗi theo `GlobalExceptionFilter` (`{statusCode, errorCode, message, correlationId?}`); `ThrottlerGuard` global.
- OpenAPI export: `npm run export:openapi` → `backend/openapi.json`; frontend sinh type từ file này.

### Frontend (`worktrees/MEMORIES-0013/frontend`)

- `apps/public-web` (Next.js App Router). Layout `app/(marketing)/layout.tsx` cung cấp `SiteHeader`, `SiteFooter`, `MobileBottomNav`; `SiteHeader` đã đánh dấu `aria-current="page"` theo `pathname`. Trang mẫu cùng layout: `app/(marketing)/dat-lam-rieng/page.tsx` (metadata qua `buildPageMetadata`, `Breadcrumb`), `app/(marketing)/qua-ky-niem` (danh sách có lọc/tìm từ API).
- Route constants: `lib/routes.ts` (`PUBLIC_ROUTES`); menu: `lib/nav.ts` (`MAIN_NAV`, `FOOTER_LINK_GROUPS`); thương hiệu/liên hệ: `lib/brand.ts` (`BRAND`, `CONTACT`, `SOCIAL_LINKS`); `app/sitemap.ts`.
- API client có type: `packages/api-client` (`ApiClient`, `create*Api` theo endpoint như `product-client.ts`, `generated/schema.d.ts` sinh bằng `npm run generate` trong package, không sửa tay); hook query trong `apps/public-web/lib/queries` (ví dụ `use-products.ts`, `query-keys.ts`), mapper DTO → view model trong `apps/public-web/lib/api`, `useApiClient()`.
- Component dùng chung: `components/common/*` (`Breadcrumb`, `ErrorState`, `EmptyState`, `Reveal`, `SectionHeading`, `CatalogSkeletonGrid`…), `@memories/ui` (Toast, Button, Popover…), design token trong `packages/design-system`; quy ước focus-visible/reduced-motion và `useViewportTier` đã có.

## Scope

### Backend — nội dung “Chuyện để nhớ”

- [ ] Module `content` sở hữu schema `content` với dữ liệu đủ cho trang:
  - Bài viết: slug (duy nhất), chủ đề hiển thị (nhãn, ví dụ `Lưu giữ kỷ niệm`, `Tình yêu`, `Gia đình`), các chủ đề lọc (`Gợi ý quà`, `Gợi ý lời chúc`, `Ý tưởng thiệp`, `Câu chuyện khách hàng`, `Làm quà`, `Hướng dẫn LUUMORY`), các “điều muốn nói” (needs), tiêu đề, tóm tắt, thời gian đọc (số phút), ngày xuất bản, ảnh tùy chọn + alt text, cờ nổi bật, trạng thái xuất bản.
  - Danh mục chủ đề lọc và “điều bạn muốn nói” (tiêu đề + mô tả) có thứ tự hiển thị.
  - Gợi ý lời chúc (dịp, câu mở đầu, slug), câu chuyện khách hàng (dịp, thời gian đọc, slug, tiêu đề, nội dung ngắn, ảnh tùy chọn + alt), hướng dẫn (số thứ tự, tiêu đề, tóm tắt, thời gian đọc, slug), gợi ý tìm kiếm — có thứ tự hiển thị.
  - Màu chủ đề **không** lưu dạng hex ở backend; frontend map chủ đề → token design system.
- [ ] Thiết kế domain/persistence theo clean architecture của repo; chỉ trả nội dung đã xuất bản. Giải thích mô hình (bảng riêng hay gom) trong handoff.
- [ ] Một migration `CreateContentSchema` mới (đúng quy ước), có `down` đầy đủ; tên index/constraint có prefix schema; unique slug.
- [ ] Endpoint public (không cần đăng nhập):
  - `GET /api/v1/content/stories/overview` (tên có thể điều chỉnh, ghi rõ trong handoff): trả bài nổi bật, danh sách chủ đề lọc, “điều bạn muốn nói”, gợi ý lời chúc, câu chuyện khách hàng, hướng dẫn, gợi ý tìm kiếm.
  - `GET /api/v1/content/articles` với query `category?`, `need?`, `search?`, `page`, `pageSize` (giới hạn trên hợp lý): lọc theo chủ đề lọc, theo need, tìm không phân biệt hoa thường trên tiêu đề + tóm tắt + chủ đề + needs (nên hỗ trợ bỏ dấu tiếng Việt nếu hợp lý; nếu không, ghi rõ trong handoff), sắp xếp ngày xuất bản giảm dần, trả `items`, `total`, `page`, `pageSize`, `totalPages`. Bài nổi bật không lặp trong danh sách (theo prototype).
  - Validate query bằng DTO; sai định dạng / chủ đề hoặc need không tồn tại trả 400 với `errorCode` ổn định. Ngày trả ISO 8601. Không trả ID nội bộ không cần thiết (dùng slug).
- [ ] Seed local idempotent (`npm run db:seed`) tạo đúng toàn bộ nội dung prototype (`FEATURED`, 12 `ARTICLES`, `CATS`, `INTENTS`, `WISHES`, `STORIES`, `GUIDES`, `SUGGESTIONS`), giữ nguyên câu chữ tiếng Việt.
- [ ] OpenAPI cập nhật đúng contract (DTO có decorator Swagger) và export lại `openapi.json`.
- [ ] Unit test (lọc, tìm kiếm, phân trang, mapping) và e2e test API chạy migration thật trên Postgres throwaway theo `ai/repos/backend/testing.md`: overview, danh sách mặc định, lọc chủ đề, lọc need, tìm kiếm, kết hợp lọc, rỗng, phân trang, input không hợp lệ, bài chưa xuất bản không xuất hiện.

### Frontend — trang `/chuyen-de-nho`

- [ ] Route mới `/chuyen-de-nho` trong `app/(marketing)` (header/footer/bottom nav của site), metadata/SEO qua `buildPageMetadata` (title/description/canonical/OG theo prototype, dùng `BRAND.name` thay cho chữ `LUUMORY` ở mọi nơi hiển thị, kể cả `Hướng dẫn LUUMORY`, `Thư từ LUUMORY`, `Từ người dùng LUUMORY`). Thêm vào `app/sitemap.ts`.
- [ ] Thêm `PUBLIC_ROUTES.stories = '/chuyen-de-nho'`; `MAIN_NAV` và `FOOTER_LINK_GROUPS` dùng hằng số này, bỏ `disabled`. Header đánh dấu `aria-current="page"` khi ở trang này. Không thêm các link footer riêng của prototype.
- [ ] Gọi API qua client có type mới trong `packages/api-client` (`createContentApi`), hook query trong `lib/queries` (danh sách dùng phân trang/infinite theo pattern repo, giữ dữ liệu cũ khi đổi bộ lọc), mapper DTO → view model trong `lib/api` (thời gian đọc `N phút đọc`, ngày `dd.MM.yyyy` theo prototype). Không gọi `fetch` trực tiếp trong component.
- [ ] Breadcrumb `Trang chủ / Chuyện để nhớ` theo prototype.
- [ ] **Hero**: eyebrow, H1, mô tả, CTA `Khám phá câu chuyện` (cuộn tới `Chuyện mới để đọc`) và `Tìm ý tưởng quà` (lọc chủ đề `Gợi ý quà`), tem ngày + câu trích dẫn (ẩn/hiện theo prototype).
- [ ] **Đọc trước — bài nổi bật**: ảnh (placeholder có alt khi thiếu), chủ đề, tiêu đề, tóm tắt, thời gian đọc, ngày, nút lưu, `Đọc câu chuyện`.
- [ ] **Bạn đang muốn nói điều gì?**: 8 thẻ intent; chọn để lọc theo need (bấm lại để bỏ), trạng thái active có `aria-pressed`, cuộn tới danh sách (tôn trọng reduced-motion).
- [ ] **Chuyện mới để đọc**:
  - Tab chủ đề (`Tất cả` + 6 chủ đề) có trạng thái active; ô tìm `Tìm trong Chuyện để nhớ` có nút xóa, gợi ý `Nhiều người đang tìm` (mở khi focus, đóng khi chọn/click ngoài/`Escape`, truy cập được bằng bàn phím); chip `Đang xem:` + đặt lại bộ lọc; số kết quả `N câu chuyện`.
  - Bố cục lưới theo prototype (hàng 2 – 3 – 1 bài lớn – còn lại), màu nhãn chủ đề map sang token design system.
  - `Xem thêm câu chuyện` tải trang kế tiếp từ API (5 bài/lần như prototype; trang đầu 7 bài), có skeleton khi tải, ẩn khi hết; đổi bộ lọc/tìm reset về trang đầu.
  - Trạng thái rỗng `Chưa tìm thấy câu chuyện phù hợp` + gợi ý; trạng thái lỗi API riêng (không hiển thị như rỗng) có thử lại; loading lần đầu bằng skeleton.
  - Tìm kiếm có debounce và đồng bộ trạng thái lọc với URL query (`?chu-de=…&nhu-cau=…&q=…` hoặc tương đương theo quy ước section query-state của repo) để chia sẻ/back được.
  - Mỗi thẻ: ảnh/placeholder, chủ đề, tiêu đề, tóm tắt, thời gian đọc, ngày, nút lưu (`aria-pressed`, nhãn `Lưu bài viết …`/`Bỏ lưu bài viết …`) và link `Đọc tiếp`.
- [ ] **Lưu bài**: lưu danh sách slug trong `localStorage` (key ổn định, chịu lỗi khi storage không khả dụng hoặc dữ liệu hỏng), toast `Đã lưu để đọc lại sau.` / `Đã bỏ khỏi danh sách đã lưu.`; không gây hydration mismatch.
- [ ] **Gợi ý lời chúc** (8 dịp), **Tìm lời cho tấm thiệp của bạn** → `/tao-thiep`; **Từ người dùng — Những điều đã được giữ lại** (3 câu chuyện); **Một điều bạn có thể tự làm cuối tuần này** (khối làm quà tĩnh theo prototype); **Dùng <BRAND> dễ hơn bạn nghĩ** (4 hướng dẫn); dải trích dẫn + tem.
- [ ] **Thư từ <BRAND>** (newsletter): validate email đúng thông điệp prototype, `aria-invalid`/`aria-describedby`, checkbox opt-in, trạng thái đang gửi chống submit trùng. Chưa có backend đăng ký nhận thư nên **phản hồi trung thực**: không hiển thị “Cảm ơn bạn. Lá thư tiếp theo sẽ tìm đến đúng nơi.” như thể đã đăng ký; dùng thông điệp rõ ràng rằng tính năng đang được hoàn thiện và chỉ dẫn kênh liên hệ thật (`CONTACT`).
- [ ] **CTA cuối trang**: `Tạo một tấm thiệp` → `PUBLIC_ROUTES.cardEditor`, `Tìm một món quà` → `PUBLIC_ROUTES.giftProducts`.
- [ ] Link bài viết/lời chúc/câu chuyện/hướng dẫn trỏ tới `/chuyen-de-nho/<slug>` qua một helper route duy nhất. Trang chi tiết ngoài phạm vi: route đó chưa tồn tại nên link phải không dẫn tới trải nghiệm hỏng — hoặc dẫn tới trang `not-found` hiện có của site, hoặc hiển thị phản hồi trung thực “bài viết đang được hoàn thiện”; chọn một cách, nhất quán, ghi rõ trong handoff.
- [ ] Responsive theo prototype (breakpoint desktop ≈ 1000px tương ứng `useViewportTier`/Tailwind của repo), không tràn ngang ở 375px; animation reveal tôn trọng `prefers-reduced-motion` (dùng `Reveal` có sẵn).
- [ ] Test provider-backed (fetch stub, `renderWithProviders`) cho: render overview, lọc chủ đề, lọc need (bật/tắt), tìm kiếm + gợi ý + xóa, kết hợp bộ lọc và đặt lại, tải thêm + skeleton + hết dữ liệu, rỗng, lỗi API + thử lại, lưu/bỏ lưu + toast + localStorage hỏng, newsletter validate + phản hồi trung thực, nav/route constants, đồng bộ URL query.

### Chung

- [ ] Test thay đổi liên quan; lint, typecheck, test, build pass ở cả hai repo.
- [ ] Knowledge update đề xuất trong `implementation.json.knowledge_updates` nếu phát sinh kiến thức bền vững (contract `content`, route mới, quy ước lưu bài local).

## Acceptance criteria

1. **AC1 — Schema & seed:** migration `CreateContentSchema` chạy `migration:run`/`migration:revert` sạch trên Postgres throwaway; `npm run db:seed` chạy nhiều lần không nhân bản dữ liệu và tạo đủ nội dung prototype.
2. **AC2 — API nội dung:** endpoint overview trả đủ các khối; endpoint danh sách lọc theo chủ đề, need, tìm kiếm (không phân biệt hoa thường), kết hợp được, phân trang đúng, loại bài nổi bật và bài chưa xuất bản; 400 với `errorCode` ổn định cho input không hợp lệ. OpenAPI phản ánh đúng contract. Có e2e test chạy migration thật.
3. **AC3 — Route & khung trang:** `/chuyen-de-nho` dùng header/footer/bottom nav hiện tại của site (không có header, menu mobile, footer, bottom nav của prototype); menu header/footer trỏ đúng route mới, không còn `disabled`, đánh dấu trang hiện tại; metadata/canonical/sitemap đúng; thương hiệu hiển thị theo `BRAND`.
4. **AC4 — Khám phá & lọc:** tab chủ đề, intent, tìm kiếm + gợi ý, chip đang xem, đặt lại, tải thêm, đếm kết quả hoạt động như prototype với dữ liệu từ API; trạng thái loading, rỗng và lỗi được phân biệt rõ; trạng thái lọc giữ được qua URL.
5. **AC5 — Lưu bài & newsletter:** lưu/bỏ lưu bền vững qua reload, có toast, chịu lỗi storage; newsletter validate đúng và phản hồi trung thực, không giả lập đăng ký thành công.
6. **AC6 — Nội dung & điều hướng:** đủ các section của prototype (hero, bài nổi bật, intent, danh sách, lời chúc, câu chuyện khách hàng, làm quà, hướng dẫn, trích dẫn, newsletter, CTA cuối); CTA trỏ tới route thật; link bài viết xử lý nhất quán theo quyết định đã ghi.
7. **AC7 — Thẩm mỹ, responsive & a11y:** phần nội dung bám sát prototype về bố cục, màu, typography, khoảng cách ở desktop và mobile 375px; không tràn ngang; reduced-motion được tôn trọng; điều khiển truy cập được bằng bàn phím/screen reader; dùng design system/primitive có sẵn thay vì style inline sao chép từ prototype.
8. **AC8 — Kiểm chứng:** test tự động provider-backed (frontend) và unit/e2e (backend) bao phủ các hành vi trên; lint, typecheck, test, build pass ở hai repo với evidence của cycle hiện tại.

## Out of scope

- Header, menu mobile, footer, bottom nav, link “Bỏ qua đến nội dung chính” của prototype (dùng của site hiện tại).
- Trang chi tiết bài viết `/chuyen-de-nho/[slug]` và nội dung thân bài.
- API/CMS quản trị nội dung (tạo/sửa/xuất bản bài) và trang admin.
- API đăng ký nhận thư/newsletter, gửi email.
- Đồng bộ bài đã lưu lên tài khoản người dùng (chỉ lưu local).
- Upload ảnh bài viết thật (ảnh tùy chọn, thiếu thì dùng placeholder).

## Technical notes

- Module/file liên quan: backend `libs/modules/content` (tham khảo `libs/modules/product-catalog`), `libs/platform/database/src/migrations`, `apps/cli/src/commands/seed.command.ts`, `apps/api` (đăng ký module); frontend `apps/public-web/app/(marketing)`, `lib/routes.ts`, `lib/nav.ts`, `app/sitemap.ts`, `lib/queries`, `lib/api`, `components/stories/` (thư mục tính năng mới), `packages/api-client`.
- Thứ tự phụ thuộc: contract backend + `openapi.json` phải xong trước khi frontend sinh type (`packages/api-client` đọc `../../../backend/openapi.json`, tức `worktrees/MEMORIES-0013/backend/openapi.json`).
- Logic lọc của prototype (`match`): chủ đề lọc so với `filters` của bài (không phải nhãn `cat` hiển thị); chọn intent reset chủ đề về `Tất cả`, chọn chủ đề reset intent; tìm kiếm trên `title + excerpt + cat + needs`. Prototype hiển thị `visible = 7` bài đầu, mỗi lần tải thêm `+5`.
- Màu nhãn chủ đề theo `CAT_COLOR` (`#743F45`, `#C98786`, `#9A8798`, `#879782`, `#9CAFB7`, `#A28468`, `#B69663`) — map sang token design system gần nhất, không hardcode hex rải rác.
- Ảnh trong prototype là `image-slot` placeholder; triển khai dùng ảnh từ API nếu có, nếu không dùng placeholder có tên truy cập được (alt từ `imgAlt`).
- Branch MEMORIES-0012 (`/tra-cuu-don-hang`) cũng sửa `lib/routes.ts`, `lib/nav.ts` và có thể sửa seed command/migrations; khi tích hợp cần xử lý xung đột, không tự merge branch khác.
- Edge case: không có bài nào khớp, đúng 7 bài (ẩn `Xem thêm`), tìm kiếm có khoảng trắng/hoa thường, đổi bộ lọc khi đang tải thêm (bỏ kết quả cũ), localStorage bị chặn hoặc chứa JSON hỏng, slug đã lưu không còn tồn tại, overview lỗi nhưng danh sách thành công (và ngược lại).

## Constraints

- Không quản lý worktree/branch.
- Không commit hoặc push.
- Không đọc secret.
- Không sửa ngoài worktree khai báo.
