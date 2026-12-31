# MEMORIES-0012: Triển khai trang tra cứu đơn hàng

## Jira

- Type: `epic`
- Parent: `-`
- Epic: `MEMORIES-0012`
- Repository triển khai: `backend`, `frontend`
- Route chính: `/tra-cuu-don-hang` (public-web)
- Prototype chuẩn: `worktrees/MEMORIES-0012/docs/prototype/Tra-cuu-don.dc.html` (bản gốc: `prototype/tra-cuu-don-hang/Tra cuu don.dc.html`; `support.js` chỉ là runtime của prototype, không phải yêu cầu)

## Goal

Khách hàng không cần đăng nhập có thể tra cứu một đơn hàng bằng **mã đơn + số điện thoại hoặc email đã dùng khi đặt hàng**, rồi xem hành trình đơn (các bước, bước hiện tại, tiến độ), việc cần làm, sản phẩm trong đơn, ảnh quá trình, các cập nhật gần đây, thanh toán, thông tin giao hàng đã được che bớt và kênh hỗ trợ.

Giao diện, nội dung, trạng thái và responsive của phần nội dung trang phải bám sát prototype. **Header và footer dùng lại của website hiện tại** (`SiteHeader`, `SiteFooter`, `MobileBottomNav` qua layout `(marketing)`), **không** dựng header/footer/menu mobile của prototype. Dữ liệu đơn đến từ API backend thật, không đọc dữ liệu demo cứng trong frontend production.

## Background

- Menu header/footer đang có mục `Tra cứu đơn` trỏ tới `/orders/lookup`; route này chỉ là trang stub một tiêu đề, nằm ngoài layout `(marketing)` nên không có header/footer.
- Backend có module `orders`, `payments`, `shipping` nhưng chỉ là khung rỗng (README + module class), chưa có bảng, domain hay API.
- Prototype dùng 4 đơn demo trong JavaScript (`ORDERS`) với các tình huống: đang sản xuất + chờ thanh toán phần còn lại, đang vận chuyển, chờ duyệt mẫu, đã giao. Các tình huống này là dữ liệu tham chiếu cho seed local và test, không phải dữ liệu production.

## Current system

### Backend (`worktrees/MEMORIES-0012/backend`)

- NestJS monorepo, clean architecture theo module trong `libs/modules/<module>/src/{domain,application,infrastructure,presentation}`; module mẫu đầy đủ: `libs/modules/product-catalog` (domain entity, repository port, TypeORM repository + mapper + `*.orm-entity.ts`, use case, controller + DTO, seed use case).
- Mỗi bounded context sở hữu schema Postgres riêng; migration nằm trong `libs/platform/database/src/migrations`, mỗi schema một file `Create<Context>Schema`, tạo bằng `npm run migration:create -- <Name>` / `migration:generate` (không tự đặt tên file thủ công ngoài quy ước timestamp-PascalCase). `synchronize` luôn tắt.
- Không tạo TypeORM relation xuyên bounded context; lưu ID tham chiếu.
- Seed local qua `npm run db:seed` (`apps/cli/src/commands/seed.command.ts` gọi các `Seed*UseCase`), phải idempotent.
- Prefix API `/api/v1`; response thành công trả thẳng DTO; lỗi theo `GlobalExceptionFilter` (`{statusCode, errorCode, message, correlationId?}`); `ThrottlerGuard` global, có thể siết riêng cho route nhạy cảm.
- OpenAPI export: `npm run export:openapi` → `backend/openapi.json`, frontend sinh type từ file này.

### Frontend (`worktrees/MEMORIES-0012/frontend`)

- `apps/public-web` (Next.js App Router). Layout `(marketing)` cung cấp `SiteHeader`, `SiteFooter`, `MobileBottomNav`, `ShopProvider`. Ví dụ trang cùng layout: `app/(marketing)/dat-lam-rieng/page.tsx` (metadata qua `buildPageMetadata`, `Breadcrumb`).
- Route constants: `lib/routes.ts` (`PUBLIC_ROUTES`), menu: `lib/nav.ts` (`MAIN_NAV`, `FOOTER_LINK_GROUPS`).
- API client có type: `packages/api-client` (`ApiClient`, `create*Api` theo endpoint, `generated/schema.d.ts` sinh bằng `npm run generate` trong package, không sửa tay); hook query/mutation trong `apps/public-web/lib/queries`, mapper DTO → view model trong `apps/public-web/lib/api`, `useApiClient()`.
- Component dùng chung: `components/common/*` (`Breadcrumb`, `ErrorState`, `EmptyState`, `Price`, `Reveal`, `SectionHeading`…), `@memories/ui` (Dialog/Drawer/Popover/Toast, Button…), design token trong `packages/design-system`. Quy ước focus-visible/reduced-motion và `useViewportTier` đã có sẵn.

## Scope

### Backend — đọc dữ liệu đơn hàng

- [ ] Module `orders` sở hữu schema `orders` với dữ liệu đủ cho trang tra cứu: đơn (mã đơn, trạng thái, ngày đặt, cập nhật gần nhất, khoảng ngày dự kiến giao hoặc ngày đã giao, thông tin liên hệ người đặt dùng để xác minh), các dòng sản phẩm (tên, loại, số lượng, đơn giá, thuộc tính cá nhân hóa dạng cặp nhãn–giá trị, ảnh tùy chọn), hành trình (danh sách bước có thứ tự, thời điểm hoàn thành, bước hiện tại, CTA của bước nếu có), việc cần làm (nếu có), ảnh quá trình (tùy chọn), nhật ký cập nhật, thanh toán (tổng, đã trả, trạng thái, phương thức, lịch sử), giao hàng (người nhận, SĐT, khu vực, phương thức, đơn vị vận chuyển, mã vận đơn, nhật ký vận chuyển).
- [ ] Thiết kế domain/persistence theo clean architecture của repo. Có thể gom thanh toán/giao hàng phục vụ tra cứu vào read model của `orders` nếu chưa có nghiệp vụ payments/shipping thật; giải thích lựa chọn trong handoff. Tiền lưu `numeric` theo VND, không dùng float.
- [ ] Một migration `Create<…>Schema` mới cho schema `orders` (đúng quy ước sau MEMORIES consolidation), có `down` đầy đủ; tên index/constraint có prefix schema.
- [ ] Endpoint public `POST /api/v1/orders/lookup` với body `{ code, contact }`:
  - Chuẩn hóa mã đơn (trim, bỏ khoảng trắng, uppercase) và liên hệ (email lowercase; số điện thoại bỏ khoảng trắng/dấu chấm/gạch/ngoặc, chấp nhận dạng `+84…` tương đương `0…`).
  - Validate input bằng DTO; sai định dạng trả 400 với `errorCode` ổn định.
  - Chỉ trả dữ liệu khi mã đơn tồn tại **và** liên hệ khớp; mọi trường hợp không khớp (sai mã, sai liên hệ, đơn không tồn tại) trả **cùng một** phản hồi 404 với `errorCode` `order_not_found`, không để lộ việc mã đơn có tồn tại hay không.
  - So khớp liên hệ không phụ thuộc thời gian phản hồi theo kết quả một cách dễ khai thác (ít nhất không trả sớm khác biệt rõ rệt giữa “sai mã” và “sai liên hệ”).
  - Rate limit riêng chặt hơn mặc định cho endpoint này (ví dụ theo IP), vượt ngưỡng trả 429.
  - Response chỉ chứa thông tin đã che: SĐT người nhận dạng `090 ••• •567`, không trả địa chỉ chi tiết (chỉ khu vực), không trả email/SĐT người đặt, không trả ID nội bộ không cần thiết. Thời gian trả ISO 8601; tiền trả số nguyên VND.
- [ ] Seed local idempotent (`npm run db:seed`) tạo 4 đơn demo tương ứng 4 tình huống của prototype (mã `LM240815A7F2`, `LM240902B1C8`, `LM240910D4E3`, `LM240820C3K1` cùng SĐT/email xác minh như prototype).
- [ ] OpenAPI cập nhật đúng contract (DTO có decorator Swagger) và export lại `openapi.json`.
- [ ] Unit test (chuẩn hóa, so khớp, che dữ liệu, mapping) và e2e test API chạy migration thật trên Postgres throwaway theo `ai/repos/backend/testing.md`: tìm thấy, sai liên hệ, sai mã, input không hợp lệ, liên hệ dạng `+84`, che dữ liệu.

### Frontend — trang tra cứu

- [ ] Route mới `/tra-cuu-don-hang` trong `app/(marketing)` (header/footer/bottom nav của site), metadata/SEO qua `buildPageMetadata` (canonical `/tra-cuu-don-hang`, mô tả theo prototype, dùng `BRAND.name` thay cho chữ `LUUMORY` của prototype ở mọi nơi hiển thị).
- [ ] Thêm `PUBLIC_ROUTES.orderLookup = '/tra-cuu-don-hang'`; cập nhật `MAIN_NAV` và `FOOTER_LINK_GROUPS` dùng hằng số này; `/orders/lookup` chuyển hướng vĩnh viễn sang `/tra-cuu-don-hang` (xóa stub cũ). Header đánh dấu `aria-current="page"` khi ở trang này.
- [ ] Breadcrumb `Trang chủ / Tra cứu đơn` theo prototype.
- [ ] Hero + **Phiếu tra cứu** theo prototype: eyebrow, H1, mô tả, 3 cam kết, form có nhãn, icon, placeholder, thông điệp bảo mật, nút `Tôi không nhớ mã đơn`.
  - Validate phía client đúng thông điệp prototype: thiếu mã; mã < 8 ký tự; thiếu liên hệ; liên hệ không phải SĐT/email hợp lệ. Lỗi gắn `aria-describedby`/`aria-invalid`, focus về trường lỗi đầu tiên; gõ lại xóa lỗi của trường đó.
  - Đang gửi: nút disabled, spinner, nhãn `Đang tra cứu…`; chặn submit trùng.
  - Khối “Mã demo để thử” chỉ hiển thị ngoài production (dựa vào biến môi trường public hiện có), bấm để điền sẵn mã + liên hệ của 4 đơn seed.
- [ ] Gọi API qua client có type mới trong `packages/api-client` (`createOrderApi`), hook mutation trong `lib/queries`, mapper DTO → view model trong `lib/api` (định dạng tiền `vi-VN` + `₫`, ngày `dd/MM/yyyy · HH:mm` theo múi giờ Việt Nam, khoảng ngày dự kiến). Không gọi `fetch` trực tiếp trong component.
- [ ] Vùng kết quả có `aria-live="polite"` với các trạng thái:
  - Chưa tra cứu: dải “hành trình” 6 chặng + câu dẫn theo prototype.
  - Không tìm thấy (404 `order_not_found`): khối `Chưa tìm thấy đơn hàng`, nút `Thử lại` (xóa form, focus mã đơn) và `Liên hệ hỗ trợ`.
  - Lỗi khác (mạng, 5xx, 429): thông điệp riêng, trung thực, có thử lại; không hiển thị như “không tìm thấy”.
  - Tìm thấy: cuộn mượt tới kết quả (tôn trọng reduced-motion), render đủ các khối của prototype.
- [ ] Khối kết quả theo prototype: mã đơn, headline, badge trạng thái màu theo trạng thái, nút `Sao chép mã đơn` (clipboard + toast), thông tin đặt ngày/cập nhật/dự kiến giao; **Hành trình đơn hàng** với progressbar có ARIA, đếm bước, thông điệp tiến độ (đặc biệt cho `Chờ duyệt mẫu`), stepper ngang ở desktop + panel “Bước hiện tại” (CTA bước, thông tin vận chuyển) và timeline dọc ở mobile (mô tả từng bước, CTA của bước hiện tại); **Việc bạn cần làm** (thanh toán: tổng/đã trả/còn lại; duyệt mẫu); khối **Món quà đã đến nơi** cho đơn đã giao; **Sản phẩm trong đơn**; **Ảnh phía sau món quà** khi có; **Những cập nhật gần đây** (5 mục đầu, `Xem tất cả cập nhật`); sidebar **Thanh toán**, **Giao đến** (dữ liệu đã che + ghi chú), **Cần hỗ trợ?**. Ảnh thiếu dùng placeholder có tên truy cập được.
- [ ] Các section tĩnh dưới kết quả: **Hành trình một món quà** (4 chặng), **Câu hỏi thường gặp** (accordion `aria-expanded`, một mục mở tại một thời điểm), CTA cuối trang (`Khám phá quà kỷ niệm`, `Tạo thiệp`… theo prototype, link tới route thật).
- [ ] Dialog dùng primitive Dialog có sẵn (focus trap, `Escape`, khóa scroll, trả focus): `Tìm lại mã đơn hàng`, `Chi tiết thanh toán`, `Nhắn với <BRAND>` (form hỗ trợ: mã đơn readonly, chủ đề, nội dung), `Đánh giá sản phẩm` (chọn sao có `aria-pressed`, nội dung, ảnh tùy chọn), `Bản thiết kế của bạn` (duyệt / yêu cầu chỉnh sửa), `Theo dõi vận chuyển` (đơn vị, mã vận đơn, nhật ký).
- [ ] Các thao tác chưa có backend (thanh toán, duyệt mẫu, yêu cầu chỉnh sửa, gửi hỗ trợ, gửi đánh giá, xác nhận đã nhận, mua lại) phải có UI hoàn chỉnh nhưng **phản hồi trung thực**: không hiển thị “đã gửi/đã ghi nhận/đã thanh toán thành công”; dùng thông điệp rõ ràng rằng tính năng đang được hoàn thiện và chỉ dẫn liên hệ qua kênh hỗ trợ thật (`CONTACT`). `Mua lại` có thể dẫn tới trang quà kỷ niệm.
- [ ] Responsive theo prototype (breakpoint mobile ≈ 900px tương ứng `useViewportTier`/Tailwind của repo), không tràn ngang ở 375px; animation tôn trọng `prefers-reduced-motion`.
- [ ] Test provider-backed (fetch stub, `renderWithProviders`) cho: validate form, gửi request đúng body/endpoint, loading, tìm thấy (từng tình huống: thanh toán, vận chuyển, duyệt mẫu, đã giao), không tìm thấy, lỗi mạng/429, sao chép mã, mở rộng cập nhật, FAQ, các dialog và phản hồi trung thực, khối demo ẩn ở production, nav/redirect route.

### Chung

- [ ] Test thay đổi liên quan; lint, typecheck, test, build pass ở cả hai repo.
- [ ] Knowledge update đề xuất trong `implementation.json.knowledge_updates` nếu phát sinh kiến thức bền vững (contract `orders/lookup`, quy ước che dữ liệu, route mới).

## Acceptance criteria

1. **AC1 — Schema & seed:** migration mới tạo schema `orders` chạy `migration:run`/`migration:revert` sạch trên Postgres throwaway; `npm run db:seed` chạy nhiều lần không nhân bản dữ liệu và tạo đủ 4 đơn demo của prototype.
2. **AC2 — API tra cứu:** `POST /api/v1/orders/lookup` trả đúng DTO khi mã + liên hệ khớp (kể cả mã chữ thường/có khoảng trắng, SĐT có định dạng hoặc dạng `+84`, email khác hoa thường); trả cùng 404 `order_not_found` cho sai mã, sai liên hệ và đơn không tồn tại; 400 cho input không hợp lệ; 429 khi vượt rate limit riêng. Có e2e test chạy migration thật.
3. **AC3 — Bảo vệ dữ liệu:** response không chứa thông tin liên hệ người đặt, địa chỉ chi tiết hay SĐT người nhận đầy đủ; SĐT người nhận được che theo prototype. OpenAPI phản ánh đúng contract.
4. **AC4 — Route & khung trang:** `/tra-cuu-don-hang` dùng header/footer/bottom nav hiện tại của site (không có header/footer/menu của prototype); `/orders/lookup` chuyển hướng vĩnh viễn; menu header/footer trỏ đúng route mới và đánh dấu trang hiện tại; metadata/canonical đúng; thương hiệu hiển thị theo `BRAND`.
5. **AC5 — Form tra cứu:** validate, thông điệp lỗi, trạng thái loading, chống submit trùng, nút `Tôi không nhớ mã đơn`, khối mã demo (ẩn ở production) hoạt động như prototype và truy cập được bằng bàn phím/screen reader.
6. **AC6 — Kết quả:** với từng đơn seed, trang hiển thị đúng headline, trạng thái, tiến độ (progressbar ARIA), stepper desktop/timeline mobile, bước hiện tại và CTA, việc cần làm, sản phẩm, ảnh quá trình, cập nhật (rút gọn/mở rộng), thanh toán, giao hàng đã che, hỗ trợ; trạng thái chưa tra cứu, không tìm thấy và lỗi khác được phân biệt rõ.
7. **AC7 — Dialog & thao tác:** 6 dialog mở/đóng đúng, có focus trap, `Escape`, trả focus; sao chép mã có toast; mọi thao tác chưa có backend phản hồi trung thực, không giả lập thành công.
8. **AC8 — Thẩm mỹ & responsive:** phần nội dung bám sát prototype về bố cục, màu, typography, khoảng cách ở desktop và mobile 375px; không tràn ngang; reduced-motion được tôn trọng; dùng design system/primitive có sẵn thay vì style inline sao chép từ prototype.
9. **AC9 — Kiểm chứng:** test tự động provider-backed (frontend) và unit/e2e (backend) bao phủ các hành vi trên; lint, typecheck, test, build pass ở hai repo với evidence của cycle hiện tại.

## Out of scope

- Header, footer, menu mobile, thanh tìm kiếm, giỏ hàng của prototype (dùng của site hiện tại).
- Tạo/đặt đơn hàng, checkout, cổng thanh toán, tích hợp đơn vị vận chuyển thật, gửi email/SMS.
- API ghi cho: thanh toán, duyệt mẫu, yêu cầu chỉnh sửa, gửi hỗ trợ, đánh giá, xác nhận đã nhận, mua lại (chỉ UI với phản hồi trung thực).
- Trang quản trị đơn hàng (admin-web) và trang “Đơn hàng của tôi” cho người đã đăng nhập.
- Upload ảnh đánh giá thật.

## Technical notes

- Module/file liên quan: backend `libs/modules/orders` (tham khảo cấu trúc `libs/modules/product-catalog`), `libs/platform/database/src/migrations`, `apps/cli/src/commands/seed.command.ts`, `apps/api` (đăng ký module); frontend `apps/public-web/app/(marketing)`, `app/(commerce)/orders/lookup`, `lib/routes.ts`, `lib/nav.ts`, `lib/queries`, `lib/api`, `components/` (thư mục tính năng mới, ví dụ `components/order-lookup/`), `packages/api-client`.
- Thứ tự phụ thuộc: contract backend + `openapi.json` phải xong trước khi frontend sinh type (`packages/api-client` đọc `../../../backend/openapi.json`, tức `worktrees/MEMORIES-0012/backend/openapi.json`).
- Trạng thái và màu badge theo prototype: `Đang sản xuất` (vàng antique gold), `Đang vận chuyển` (xanh xám), `Chờ duyệt mẫu` (hồng), `Đã giao` (sage) — map sang token design system gần nhất, không hardcode hex rải rác.
- Tiến độ: `doneCount = min(current + 1, total)`, phần trăm làm tròn bội số 5; thông điệp riêng khi bước hiện tại là `Chờ duyệt mẫu` (theo logic prototype `buildSteps`/`renderVals`).
- Edge case: đơn không có carrier (ẩn thông tin vận đơn), không có ảnh quá trình, không có việc cần làm, ≤ 5 cập nhật (ẩn nút mở rộng), đã thanh toán đủ (còn lại 0₫), tra cứu lại đơn khác khi đang hiển thị kết quả (reset trạng thái mở rộng/dialog), clipboard không khả dụng.

## Constraints

- Không quản lý worktree/branch.
- Không commit hoặc push.
- Không đọc secret.
- Không sửa ngoài worktree khai báo.
