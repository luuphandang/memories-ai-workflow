# Memories Frontend Source Map

| Khái niệm | Đường dẫn | Ghi chú |
|---|---|---|
| App bootstrap | `apps/{admin-web,public-web}/app/layout.tsx` + `app/providers.tsx` | `providers.tsx` wrap `QueryProvider`/`AuthProvider`/Toast |
| Route/page | `apps/admin-web/app/(dashboard)/*/page.tsx`, `apps/public-web/app/{(auth),(account),(cards),(commerce),(marketing)}/**/page.tsx` | Đa số là stub tĩnh — xem `known-issues.md` |
| Shared components | `packages/ui/src/components/{button,card,input,label,toast}.tsx` | Chỉ 5 component, viết tay theo phong cách shadcn/ui |
| Feature modules | `apps/admin-web/components/{auth-guard,dashboard-nav}.tsx` | `public-web/components/` hiện trống (0 file) |
| API client | `packages/api-client/src/{http-client,media-client,errors}.ts`, `packages/api-client/src/generated/schema.d.ts` | `schema.d.ts` sinh tự động từ `openapi.json` của backend |
| State/store | `packages/auth/src/{auth-provider,token-store,token-provider}.tsx`, `packages/query/src/{query-client,query-provider,query-key-factory}.ts` | Không có zustand/redux/jotai |
| Tests | `apps/{admin-web,public-web}/test/*.spec.tsx`, `packages/*/test/*.spec.ts` | Vitest + Testing Library, chưa có E2E |

## Tra cứu đơn hàng (`/tra-cuu-don-hang`)

- Route: `apps/public-web/app/(marketing)/tra-cuu-don-hang/page.tsx` (`PUBLIC_ROUTES.orderLookup`); URL cũ `/orders/lookup` (`app/(commerce)/orders/lookup/page.tsx`) chỉ `permanentRedirect` sang route mới.
- API: `createOrderApi(client).lookupOrder({ code, contact })` trong `packages/api-client/src/order-client.ts` (`POST /orders/lookup`; không khớp trả `ApiClientError` với `errorCode` `order_not_found`).
- State: mutation `useOrderLookup` (`lib/queries/use-order-lookup.ts`) — liên hệ người mua không bao giờ nằm trong query key; mapper DTO → view model `lib/api/map-order-lookup.ts` (tiền vi-VN `₫`, ngày giờ `dd/MM/yyyy · HH:mm` theo `Asia/Ho_Chi_Minh`, khoảng ngày dự kiến), kiểu view model `lib/types/order-lookup.ts`.
- UI: `components/order-lookup/` (`OrderLookupSection` sở hữu mutation, `OrderLookupForm` thuần props, `OrderLookupHero`, `ForgotCodeDialog`, `demo-codes.ts`); validate bằng `orderLookupSchema` (`packages/validation`). Khối mã demo chỉ hiển thị khi `NEXT_PUBLIC_ENV` khác `production`.
- Kết quả: `OrderLookupSection` render vùng `aria-live` (idle `OrderLookupIdle`, 404 `OrderLookupNotFound`, lỗi khác/429 `OrderLookupError`, kết quả `OrderResult`); `order-journey.tsx` (progressbar, stepper desktop `lg`, timeline mobile), `order-result-blocks.tsx`, `order-sidebar.tsx`, `order-presentation.ts` (nhãn/tone trạng thái). Dialog dùng `OrderDialog` trên primitive `Dialog`; thao tác chưa có backend phải dùng `PendingFeatureNotice` (thông báo trung thực + `CONTACT`), không giả lập thành công. Section tĩnh: `order-lookup-guide.tsx`, `order-lookup-faq.tsx`.
