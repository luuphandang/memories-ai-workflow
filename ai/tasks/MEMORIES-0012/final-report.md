# Báo cáo MEMORIES-0012 — Triển khai trang tra cứu đơn hàng

## Kết quả kỹ thuật

- Trạng thái workflow: `completed`
- Implementation cycle: `1`
- Change cycle hiện hành: `0`
- Claude implementation: `implemented`
- Codex verdict: `pass`
- User acceptance: `accepted`

Người dùng đã xác nhận vòng hiện hành.

## Yêu cầu hiệu lực

- `ai/tasks/MEMORIES-0012/task.md`

## Nội dung triển khai

Current-state facts: [implementation-attempt: 18] [implementation-cycle: 1] [change-cycle: 0] [acceptance-state: pending] [integration-state: feature_worktree_only] [head-revision: 4a9f897b9919103fd7f8d456da3e928e4f105b6e] [unit-tests: 95 suites / 627 tests] [e2e-tests: 24 suites / 191 tests] [provenance-inventory: 88 inputs / 83 artifacts]. Attempt 15 resolves Codex cycle 3 finding lookup-timing-oracle: public lookup verifies the contact against a fixed-shape credential probe and hydrates the order aggregate only after a match, so an unknown code and a known code with a wrong contact run the identical single query (unit + real-Postgres e2e workload regression with negative control). Slice backend-order-lookup-api: OrdersModule (clean architecture) with schema `orders` (migration CreateOrdersSchema), idempotent demo seed of the 4 prototype orders registered in SeedCommand, public POST /api/v1/orders/lookup with normalization, constant-time contact matching, uniform 404 order_not_found, masked response, opt-in strict throttler (429), Swagger DTOs, OpenAPI contract test and re-exported openapi.json. Slice frontend-route-and-lookup-form: route /tra-cuu-don-hang in app/(marketing) with the site header/footer/bottom nav, buildPageMetadata canonical + BRAND.name, PUBLIC_ROUTES.orderLookup in MAIN_NAV/FOOTER_LINK_GROUPS/sitemap, /orders/lookup permanentRedirect, typed createOrderApi + generated schema, useOrderLookup mutation, DTO→view-model mapper (vi-VN ₫, dd/MM/yyyy · HH:mm Asia/Ho_Chi_Minh, delivery range), hero + Phiếu tra cứu with prototype validation, loading/duplicate-submit guard, demo codes hidden in production and the Tìm lại mã đơn hàng dialog. Result rendering (AC6-AC8) belongs to slice frontend-lookup-result. Slice frontend-lookup-result: aria-live result region with idle journey strip / not-found / failure (network, 429, 5xx) / result; OrderResult with code, headline, status badge, copy-code toast, ARIA progressbar, desktop stepper + current-step panel and mobile timeline, to-do (payment/design), delivered block, items, photos, updates (5 + expand), payment/delivery/support sidebar; six dialogs on the Dialog primitive with honest PendingFeatureNotice; Hành trình một món quà guide, single-open FAQ and closing CTAs; responsive at lg and motion-safe animations. Slice cross-repo-verification: fixed the cross-repo contract gap (nullable enums pendingAction/cta emitted as `$ref`+nullable, typed non-null in the generated client) and re-ran every configured validation for both repos (backend from an empty schema in CI order, frontend full workspaces), browser capture and fidelity against the current backend build, all skill checkers and provenance; knowledge updates cover the orders/lookup contract, masking convention, nullable enum rule, e2e seed precondition and the new route. Attempt 16 (implementation-contract fix request 001): no code change; the checklist row finding:…:major:lookup-timing-oracle is now marked completed with evidence, and lookup-order.use-case.spec was re-run (9/9, evidence/backend-order-lookup-api/attempt-016-contract-fix/01-lookup-use-case-unit-verbose.log). Attempt 17 consolidated a duplicate review_finding checklist row; attempt 18 (delivery-gate fix request 003) refreshes the stale implementation-attempt fact tag; no code change.

## Repository đã thay đổi

### backend

- `apps/api/test/media-upload-flow.e2e-spec.ts`
- `apps/api/test/openapi-contract.e2e-spec.ts`
- `apps/api/test/order-lookup-rate-limit.e2e-spec.ts`
- `apps/api/test/order-lookup.e2e-spec.ts`
- `apps/api/test/orders-persistence-invariants.e2e-spec.ts`
- `apps/cli/src/commands/seed.command.ts`
- `libs/modules/orders/src/application/seed/demo-orders.seed-data.ts`
- `libs/modules/orders/src/application/use-cases/lookup-order.use-case.ts`
- `libs/modules/orders/src/application/use-cases/order-lookup.output.ts`
- `libs/modules/orders/src/application/use-cases/seed-demo-orders.use-case.ts`
- `libs/modules/orders/src/domain/order/order-lookup-credentials.ts`
- `libs/modules/orders/src/domain/order/order-types.ts`
- `libs/modules/orders/src/domain/order/order.errors.ts`
- `libs/modules/orders/src/domain/order/order.repository.ts`
- `libs/modules/orders/src/domain/order/order.ts`
- `libs/modules/orders/src/infrastructure/persistence/order-item-attribute/order-item-attribute.orm-entity.ts`
- `libs/modules/orders/src/infrastructure/persistence/order-item/order-item.orm-entity.ts`
- `libs/modules/orders/src/infrastructure/persistence/order-payment-transaction/order-payment-transaction.orm-entity.ts`
- `libs/modules/orders/src/infrastructure/persistence/order-photo/order-photo.orm-entity.ts`
- `libs/modules/orders/src/infrastructure/persistence/order-shipment-event/order-shipment-event.orm-entity.ts`
- `libs/modules/orders/src/infrastructure/persistence/order-step/order-step.orm-entity.ts`
- `libs/modules/orders/src/infrastructure/persistence/order-update/order-update.orm-entity.ts`
- `libs/modules/orders/src/infrastructure/persistence/order/order.mapper.ts`
- `libs/modules/orders/src/infrastructure/persistence/order/order.orm-entity.ts`
- `libs/modules/orders/src/infrastructure/persistence/order/typeorm-order.repository.ts`
- `libs/modules/orders/src/orders.module.ts`
- `libs/modules/orders/src/presentation/http/lookup-order.dto.ts`
- `libs/modules/orders/src/presentation/http/order-lookup-response.dto.ts`
- `libs/modules/orders/src/presentation/http/order-lookup.controller.ts`
- `libs/modules/orders/src/public-api.ts`
- `libs/modules/orders/test/lookup-order.dto.spec.ts`
- `libs/modules/orders/test/lookup-order.use-case.spec.ts`
- `libs/modules/orders/test/order-fixture.ts`
- `libs/modules/orders/test/order-lookup-credentials.spec.ts`
- `libs/modules/orders/test/order-lookup.output.spec.ts`
- `libs/modules/orders/test/order.mapper.spec.ts`
- `libs/modules/orders/test/order.spec.ts`
- `libs/modules/orders/test/seed-demo-orders.use-case.spec.ts`
- `libs/platform/configuration/src/config/security.config.ts`
- `libs/platform/configuration/src/schemas/env.schema.ts`
- `libs/platform/context/test/runtime-context.service.spec.ts`
- `libs/platform/database/src/migrations/1796618131447-CreateOrdersSchema.ts`
- `libs/platform/security/src/public-api.ts`
- `libs/platform/security/src/security.module.ts`
- `libs/platform/security/src/strict-rate-limit.decorator.ts`
- `libs/platform/security/test/http-context-lifecycle.e2e-spec.ts`
- `libs/platform/security/test/strict-rate-limit.decorator.spec.ts`
- `openapi-contracts.json`

### frontend

- `apps/public-web/app/(commerce)/orders/lookup/page.tsx`
- `apps/public-web/app/(marketing)/tra-cuu-don-hang/page.tsx`
- `apps/public-web/app/sitemap.ts`
- `apps/public-web/components/icons.tsx`
- `apps/public-web/components/order-lookup/demo-codes.ts`
- `apps/public-web/components/order-lookup/forgot-code-dialog.tsx`
- `apps/public-web/components/order-lookup/order-dialog.tsx`
- `apps/public-web/components/order-lookup/order-dialogs.tsx`
- `apps/public-web/components/order-lookup/order-journey.tsx`
- `apps/public-web/components/order-lookup/order-lookup-faq.tsx`
- `apps/public-web/components/order-lookup/order-lookup-form.tsx`
- `apps/public-web/components/order-lookup/order-lookup-guide.tsx`
- `apps/public-web/components/order-lookup/order-lookup-hero.tsx`
- `apps/public-web/components/order-lookup/order-lookup-section.tsx`
- `apps/public-web/components/order-lookup/order-lookup-states.tsx`
- `apps/public-web/components/order-lookup/order-presentation.ts`
- `apps/public-web/components/order-lookup/order-result-blocks.tsx`
- `apps/public-web/components/order-lookup/order-result.tsx`
- `apps/public-web/components/order-lookup/order-sidebar.tsx`
- `apps/public-web/lib/api/map-order-lookup.ts`
- `apps/public-web/lib/nav.ts`
- `apps/public-web/lib/queries/query-keys.ts`
- `apps/public-web/lib/queries/use-order-lookup.ts`
- `apps/public-web/lib/routes.ts`
- `apps/public-web/lib/types/order-lookup.ts`
- `apps/public-web/test/map-order-lookup.spec.ts`
- `apps/public-web/test/order-lookup-page.spec.tsx`
- `apps/public-web/test/order-lookup-result.spec.tsx`
- `packages/api-client/src/generated/schema.d.ts`
- `packages/api-client/src/index.ts`
- `packages/api-client/src/order-client.ts`
- `packages/api-client/src/routes.ts`
- `packages/api-client/test/order-client.spec.ts`
- `packages/validation/src/index.ts`
- `packages/validation/src/order-lookup.ts`
- `packages/validation/test/order-lookup.spec.ts`


## Git diff stat

### backend

```text
apps/api/test/media-upload-flow.e2e-spec.ts        | 24 ++++++++++
 apps/api/test/openapi-contract.e2e-spec.ts         | 55 ++++++++++++++++++++++
 apps/cli/src/commands/seed.command.ts              |  5 ++
 libs/modules/orders/src/orders.module.ts           | 41 ++++++++++++++--
 libs/modules/orders/src/public-api.ts              |  5 ++
 .../configuration/src/config/security.config.ts    |  9 ++++
 .../configuration/src/schemas/env.schema.ts        |  2 +
 .../context/test/runtime-context.service.spec.ts   |  1 +
 libs/platform/security/src/public-api.ts           |  1 +
 libs/platform/security/src/security.module.ts      | 10 ++++
 .../test/http-context-lifecycle.e2e-spec.ts        |  5 +-
 openapi-contracts.json                             |  8 ++++
 12 files changed, 161 insertions(+), 5 deletions(-)
```

### frontend

```text
.../app/(commerce)/orders/lookup/page.tsx          |  13 +-
 apps/public-web/app/sitemap.ts                     |   5 +
 apps/public-web/components/icons.tsx               |  11 +
 apps/public-web/lib/nav.ts                         |   4 +-
 apps/public-web/lib/queries/query-keys.ts          |   1 +
 apps/public-web/lib/routes.ts                      |   1 +
 packages/api-client/src/generated/schema.d.ts      | 224 +++++++++++++++++++++
 packages/api-client/src/index.ts                   |   1 +
 packages/api-client/src/routes.ts                  |   3 +
 packages/validation/src/index.ts                   |   1 +
 10 files changed, 256 insertions(+), 8 deletions(-)
```


## Validation

| Repository | Passed | Commands |
|---|---:|---|
| backend | Yes | lint=passed, typecheck=passed, test=passed, build=passed, test-architecture=passed, export-openapi=passed, migration-run=passed, migration-revert=passed, migration-run=passed, test-e2e=passed |
| frontend | Yes | lint=passed, typecheck=passed, test=passed, build=passed |

## Codex review

Full review hoàn tất với đủ bảy pass và toàn bộ 84 tệp inventory được kiểm tra. Không phát hiện finding còn hiệu lực; timing-oracle trước đó đã được sửa và retest bằng SQL-workload e2e. Validation hiện tại, kiến trúc, contract, bảo mật, migration và phiên Playwright desktop/mobile đều đạt; implementation sẵn sàng chờ người dùng chấp nhận.

- blocker: 0
- major: 0
- minor: 0
- note: 0

## Knowledge updates

- ai/repos/backend/api-rules.md — approved — Public order lookup contract and opt-in strict rate limit
- ai/repos/backend/database-rules.md — approved — orders schema ownership and VND money storage
- ai/repos/frontend/source-map.md — approved — Order lookup route and feature files
- ai/repos/backend/testing.md — approved — E2E requires a seeded database (CI order)

## Git

- Script/agent không ghi Git remote; thao tác Git local được phép.
- Branch/worktree local được quản lý theo scope; evidence gắn HEAD và source snapshot hiện hành.
- Task reopened tiếp tục dùng worktree đã đăng ký; script không tạo worktree mới.
- Developer chịu trách nhiệm kiểm tra diff và thực hiện Git flow của dự án.
