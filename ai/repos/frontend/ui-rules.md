# Memories Frontend UI Rules

- Design tokens/components: token màu/radius khai báo dưới dạng CSS custom property tại `packages/design-system/src/tokens.css`, expose qua Tailwind preset dùng chung (`tailwind-preset.js`, `darkMode: 'class'`); component dựng sẵn hiện có trong `packages/ui/src/components`: `Button`, `Card` (+ `CardHeader`/`CardTitle`/`CardContent`), `Input`, `Label`, `Toast` — chưa có dialog/dropdown/select/tabs.
- Responsive breakpoints: dùng breakpoint mặc định của Tailwind (không override riêng trong preset của dự án).
- Accessibility baseline: dựa vào primitive Radix UI có sẵn (`@radix-ui/react-label`, `@radix-ui/react-slot`, `@radix-ui/react-toast`) cho hành vi accessible mặc định (focus management, ARIA) — chưa có tài liệu/checklist a11y riêng của dự án, chưa có test accessibility tự động.
- Drawer/modal/toast conventions: mới chỉ có `Toast` (Radix Toast Provider/Viewport/Root/Title/Description/Close, dùng qua hook `useToast()` — `packages/ui/src/hooks/use-toast.ts`), wired vào `app/providers.tsx` của cả 2 app. Chưa có drawer/modal nào được triển khai.
- Loading/error/empty states: mỗi app dùng quy ước file Next.js App Router (`app/loading.tsx`, `app/error.tsx`, `app/not-found.tsx`) ở cấp root; nhiều trang tính năng hiện là placeholder tĩnh (chỉ heading + 1 câu mô tả ngắn, chưa có loading/empty state thật vì chưa có data fetching) — xem `known-issues.md`.
- UI và interaction của tính năng: `[BỔ SUNG THEO TÍNH NĂNG]`

## Cập nhật (MEMORIES-0009): Dialog/Drawer/Popover đã tồn tại, không chỉ Toast

Dòng "Drawer/modal/toast conventions" ở trên ("mới chỉ có Toast ... Chưa có drawer/modal nào được triển khai") đã lỗi thời. `packages/ui/src/components` hiện có cả bốn: `Toast`, `Dialog` (modal căn giữa, portal `document.body`, focus-trap, khóa scroll), `Drawer` (panel trượt cạnh, portal `document.body`, khóa scroll) và `Popover` (surface neo tuyệt đối `absolute` vào phần tử cha `position: relative` gần nhất — KHÔNG portal). Cả `Dialog`/`Drawer`/`Popover` dùng chung hook `packages/ui/src/hooks/use-dismissable-layer.ts` (`useDismissableLayer`) để: focus-trap Tab bên trong, đóng bằng Escape, và trả focus về phần tử đã mở layer khi đóng.

`Popover` (mở rộng bởi MEMORIES-0009) nhận thêm các prop tùy chọn sau, mặc định giữ nguyên hành vi cũ cho mọi call site hiện có:
- `role?: 'menu' | 'dialog'` (mặc định `'menu'`) — dùng `'dialog'` khi nội dung là form/control tuỳ ý (không phải danh sách `<PopoverItem>` menuitem).
- `lockScroll?: boolean` (mặc định `true`, giống `Dialog`/`Drawer`) — đặt `false` cho surface nhỏ không được khóa cuộn trang nền (vd. overlay tìm kiếm neo trên header).
- `id?: string` — để một trigger button trỏ `aria-controls` vào đúng surface.

Lưu ý bổ sung (review cycle 1): khi anchor wrapper của `Popover` chỉ bọc riêng trigger thay vì cả cụm action-icon chứa nó, surface căn `align="end"` có thể tràn ra ngoài viewport ở màn hình hẹp nếu còn control khác nằm bên phải trigger trong cùng hàng — hãy đặt `Popover` bên trong cụm `relative` bao ngoài cùng (không phải wrapper riêng của trigger) khi hàng chứa nhiều icon. Ví dụ: `apps/public-web/components/site-header.tsx`'s search overlay dùng `<Popover id={...} role="dialog" lockScroll={false} anchorRef={...} ...>` là con cuối cùng của `<div className="relative ml-auto flex items-center gap-0.5">` bọc toàn bộ cụm icon (search/heart/user/cart/CTA), không chỉ bọc riêng nút trigger — cùng khuôn mẫu `relative` wrapper + `Popover` mà `UserMenuTrigger`/`AccountPopover` đã dùng cho menu tài khoản, mở rộng để an toàn ở mọi breakpoint.

## Cập nhật (MEMORIES-0010): baseline focus-visible/reduced-motion sitewide, và pattern `useViewportTier`

Dòng "Accessibility baseline" ở trên đã lỗi thời một phần: `apps/public-web/app/globals.css` (sau `@tailwind utilities`) nay có 2 rule sitewide:

```css
:focus-visible { outline: 2px solid hsl(var(--ring)); outline-offset: 2px; }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important; animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important; scroll-behavior: auto !important;
  }
}
```

- `prefers-reduced-motion`: tương đương rule gốc của prototype, áp dụng sitewide (kể cả `animate-pulse` của draft-status trong editor-top-bar.tsx).
- `:focus-visible` fallback: Tailwind v3's `.outline-none` biên dịch thành `outline: 2px solid transparent` (KHÔNG phải `outline: none`) — một rule `:focus-visible{outline:...}` đặt SAU `@tailwind utilities` THẮNG mọi `outline-none` KHÔNG có modifier (specificity bằng nhau, thứ tự nguồn quyết định). Một class có modifier (`focus:outline-none`/`focus-visible:outline-none`) có specificity CAO HƠN và KHÔNG bị ghi đè — nơi cố ý dùng nó phải tự cung cấp `focus-visible:ring-*` riêng (xem `editor-top-bar.tsx`).
- `useViewportTier` (`apps/public-web/components/editor/use-viewport-tier.ts`): khi một quyết định layout theo breakpoint phải ảnh hưởng nội dung của `Dialog`/`Drawer` (`packages/ui`) — ví dụ `Drawer`'s `side` prop — một class Tailwind responsive trên phần tử bọc ngoài KHÔNG đủ, vì cả hai primitive luôn `createPortal` ra `document.body`. Phải quyết định giá trị prop đó bằng JS (`matchMedia`), không phải bằng CSS ẩn/hiện.

## Ghi chú: container `overflow-hidden` + bo góc chứa `<Image fill>` (next/image) phải là `position: relative`

Một container dùng `overflow-hidden` cộng `rounded-*`/`border-radius` để cắt hình theo khung (vd. khung ảnh tròn/bo góc trong `apps/public-web/components/editor/editor-element.tsx`'s frame renderer) PHẢI có `position: relative` (hoặc positioned khác) trên chính nó nếu bên trong dùng next/image's `<Image fill>`.

`<Image fill>` tự render một wrapper `position: absolute; inset: 0`. Nếu container `overflow-hidden` không phải positioned ancestor gần nhất, containing block của wrapper đó sẽ nhảy lên MỘT ancestor positioned XA HƠN (ví dụ phần tử gốc `absolute` bọc ngoài toàn bộ element) — ảnh vẫn render đúng KÍCH THƯỚC nếu ancestor xa hơn đó tình cờ cùng kích thước, nhưng KHÔNG còn bị cắt theo `border-radius`/`overflow-hidden` của container gần đó nữa, vì containing block quyết định vùng `inset:0` giãn tới, không phải DOM ancestry gần nhất.

Lỗi này rất dễ lọt qua test bằng mắt hoặc bằng ảnh chụp trạng thái RỖNG (placeholder/text căn giữa nhỏ, không bao giờ chạm tới biên cắt) — chỉ lộ ra khi container có NỘI DUNG THẬT lấp đầy toàn bộ khung (ảnh thật qua `object-cover`). Kiểm chứng bằng cách lấy mẫu điểm ảnh ở góc bounding-box (ngoài vùng hình tròn/bo góc nội tiếp) của một khung ĐÃ CÓ ảnh thật, không chỉ khung rỗng.

Sửa: thêm `relative` vào class của chính container `overflow-hidden` đó.

## Ghi chú: toast/notification `fixed` gần đáy màn hình mobile phải đo chiều cao thật của chrome đáy động, không dùng offset tĩnh

Trong `apps/public-web/components/editor/editor-view.tsx`, ngăn xếp toast (`role="status"`, `fixed inset-x-0 ... bottom-*`) từng dùng một class Tailwind tĩnh (`bottom-36`) cho tier mobile, được ước lượng để "vừa đủ" che qua thanh điều hướng đáy (`<nav>`, `h-16`=64px). Giá trị tĩnh này chỉ tính chiều cao của `<nav>`, không tính banner "Thiết kế trên màn hình lớn sẽ thuận tiện hơn." (`role="note"`) render ngay phía trên `<nav>` khi chưa bị đóng — banner này có chiều cao thay đổi theo độ dài text sau khi wrap dòng (đo thực tế: nav 64px + note 60px = 124px, trong khi offset tĩnh chỉ chừa 144px từ mép dưới, nhưng lại KHÔNG trừ luôn chiều cao của page-manager strip luôn hiển thị bên dưới `<nav>` — tổng chrome đáy thực tế đo được là 204px). Kết quả: khi đủ 4 toast xếp chồng (mức tối đa hiện tại), toast cũ nhất trong ngăn xếp đè lên banner, cắt mất chữ của cả hai.

Cách khắc phục bền vững: bọc toàn bộ chrome đáy động (banner + `<nav>` + page-manager) trong một `<div ref={mobileBottomChromeRef}>` (một `shrink-0` bình thường, KHÔNG dùng `display:contents` — `display:contents` khiến `getBoundingClientRect()` trên chính div đó trả về rect rỗng), đo `getBoundingClientRect().height` của nó qua `ResizeObserver` vào state, rồi set `style={{ bottom: mobileBottomChromeHeight + 16 }}` (inline style, không phải class Tailwind tĩnh) cho ngăn xếp toast ở tier mobile. Áp dụng cho MỌI phần tử `fixed` gần đáy phải né một cụm chrome có chiều cao không cố định (banner có thể đóng được, nội dung có thể wrap dòng, v.v.) trong toàn bộ app — không chỉ riêng editor.

## Ghi chú: render trạng thái query theo từng section (MEMORIES-0011)

Khi một section tự load dữ liệu bằng TanStack Query (vd. `TemplatesTeaser`, `GiftsTeaser`), phân nhánh theo **có dữ liệu đã resolve hay chưa**, KHÔNG theo số phần tử:
- `hasData = query.data !== undefined`, tính cả trang rỗng đã load thành công. `hasItems = mapped.length > 0`.
- `query.isPending` → `CatalogSkeletonGrid` có `label` riêng (role status), cùng `gridClassName` với grid thật (vd. `grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3`) và `mediaClassName` khớp tỉ lệ ảnh của card (vd. `aspect-[4/3]`).
- `!hasData` (lỗi khi chưa có cache) → `ErrorState` dạng block (mặc định) kèm `onRetry={() => void query.refetch()}`. Lỗi ở section nào thì chỉ section đó retry, không đụng section khác hay trang.
- `query.isError && hasData` (background refetch lỗi, TanStack vẫn giữ data cũ) → GIỮ nguyên grid hoặc `EmptyState` đã cache, thêm `ErrorState variant="inline"`. Không được thay nội dung đang dùng được bằng block error.
- `hasData && query.isFetching` → `<p role="status" aria-live="polite" className="sr-only">` thông báo "Đang cập nhật…", grid gắn `aria-busy` và giảm opacity, không quay lại skeleton.
- Thành công nhưng rỗng → `EmptyState`. Không bao giờ fallback sang dữ liệu mock. CTA và heading của section vẫn hiển thị ở mọi trạng thái.

Bộ lọc (tab) lấy từ dữ liệu: tab là `Tất cả` cộng các giá trị riêng biệt có trong item đã render, giữ đúng thứ tự API. Nếu refetch làm mất giá trị đang chọn thì tính `selected` quay về `Tất cả` (đồng bộ lại state) thay vì hiển thị grid rỗng.

`CatalogSkeletonGrid` (`label`, `gridClassName`, `mediaClassName`) và `ErrorState` (`variant: 'block' | 'inline'`, `className`) đều có option tùy chọn với default tương thích caller cũ. Hãy dùng lại thay vì viết skeleton/error riêng.
