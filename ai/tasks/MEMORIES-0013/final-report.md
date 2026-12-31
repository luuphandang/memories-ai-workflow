# Báo cáo MEMORIES-0013 — Triển khai trang Chuyện để nhớ

## Kết quả kỹ thuật

- Trạng thái workflow: `awaiting_user_acceptance`
- Implementation cycle: `1`
- Change cycle hiện hành: `0`
- Claude implementation: `implemented`
- Codex verdict: `pass`
- User acceptance: `pending`

**Kết quả đã đạt cổng kỹ thuật nhưng chưa được xem là hoàn thành.** Người dùng cần kiểm tra và chạy `./ai/bin/ai task accept MEMORIES-0013`. Nếu chưa đúng, dùng `request-change` thay vì accept.

## Yêu cầu hiệu lực

- `ai/tasks/MEMORIES-0013/task.md`

## Nội dung triển khai

All five slices implemented and validated in both repositories. Backend: content module, migration, idempotent seed, overview + article list API. Frontend: route /chuyen-de-nho with every prototype section: hero, featured story, needs, filters/search/list, wishes, customer stories, DIY block, guides, quote, newsletter with an honest 'not available yet' answer, final CTAs; saved articles persist in localStorage with toasts. The final slice changed no source code: it reran the full validation of both repositories and completed the knowledge updates. Correction (validation attempt 3): the test:e2e failure in auth-flow was a port collision in the test setup, not an auth defect; the 13 backend suites that use supertest now listen once on 127.0.0.1. No production code changed. Correction (delivery gates attempt 4): added the machine-checkable current-state facts required by the evidence-freshness gate; no source file or evidence artifact changed and no test was rerun. Correction (review cycle 1, missing-fidelity-matrix): added a measured fidelity matrix (66 entries: 12 sections and 10 states at 375x812, 768x1024 and 1440x900). It exposed two wrong tablet layouts (featured story, DIY block) and two small newsletter/description differences; all are fixed. All frontend validation was rerun; the backend is unchanged.

## Repository đã thay đổi

### backend

- `apps/api/test/auth-flow.e2e-spec.ts`
- `apps/api/test/card-templates.e2e-spec.ts`
- `apps/api/test/catalog-inactive-terms.e2e-spec.ts`
- `apps/api/test/catalog.e2e-spec.ts`
- `apps/api/test/content.e2e-spec.ts`
- `apps/api/test/health.e2e-spec.ts`
- `apps/api/test/media-upload-flow.e2e-spec.ts`
- `apps/api/test/oauth-flow.e2e-spec.ts`
- `apps/api/test/openapi-contract.e2e-spec.ts`
- `apps/api/test/products.e2e-spec.ts`
- `apps/api/test/rate-limit.e2e-spec.ts`
- `apps/api/test/security-headers.e2e-spec.ts`
- `apps/cli/src/commands/seed.command.ts`
- `libs/modules/content/src/application/article-output.ts`
- `libs/modules/content/src/application/seed/content-seed-data.ts`
- `libs/modules/content/src/application/use-cases/get-stories-overview.use-case.ts`
- `libs/modules/content/src/application/use-cases/list-articles.use-case.ts`
- `libs/modules/content/src/application/use-cases/seed-content.use-case.ts`
- `libs/modules/content/src/content.module.ts`
- `libs/modules/content/src/domain/article/article.repository.ts`
- `libs/modules/content/src/domain/article/article.ts`
- `libs/modules/content/src/domain/catalog/content-catalog.repository.ts`
- `libs/modules/content/src/domain/content-errors.ts`
- `libs/modules/content/src/domain/search-text.ts`
- `libs/modules/content/src/domain/slug.ts`
- `libs/modules/content/src/infrastructure/persistence/article-category/article-category.orm-entity.ts`
- `libs/modules/content/src/infrastructure/persistence/article-need/article-need.orm-entity.ts`
- `libs/modules/content/src/infrastructure/persistence/article/article-row.mapper.ts`
- `libs/modules/content/src/infrastructure/persistence/article/article.orm-entity.ts`
- `libs/modules/content/src/infrastructure/persistence/article/typeorm-article.repository.ts`
- `libs/modules/content/src/infrastructure/persistence/category/category.orm-entity.ts`
- `libs/modules/content/src/infrastructure/persistence/content-catalog/typeorm-content-catalog.repository.ts`
- `libs/modules/content/src/infrastructure/persistence/customer-story/customer-story.orm-entity.ts`
- `libs/modules/content/src/infrastructure/persistence/guide/guide.orm-entity.ts`
- `libs/modules/content/src/infrastructure/persistence/need/need.orm-entity.ts`
- `libs/modules/content/src/infrastructure/persistence/search-suggestion/search-suggestion.orm-entity.ts`
- `libs/modules/content/src/infrastructure/persistence/wish-prompt/wish-prompt.orm-entity.ts`
- `libs/modules/content/src/presentation/http/content-response.dto.ts`
- `libs/modules/content/src/presentation/http/content.controller.ts`
- `libs/modules/content/src/presentation/http/list-articles.dto.ts`
- `libs/modules/content/src/public-api.ts`
- `libs/modules/content/test/article.fixture.ts`
- `libs/modules/content/test/article.spec.ts`
- `libs/modules/content/test/content-seed-data.spec.ts`
- `libs/modules/content/test/get-stories-overview.use-case.spec.ts`
- `libs/modules/content/test/list-articles.dto.spec.ts`
- `libs/modules/content/test/list-articles.use-case.spec.ts`
- `libs/modules/content/test/typeorm-article.repository.spec.ts`
- `libs/platform/context/test/runtime-context.service.spec.ts`
- `libs/platform/database/src/migrations/1798004757261-CreateContentSchema.ts`
- `libs/platform/observability/test/logger.module.spec.ts`
- `libs/platform/security/test/http-context-lifecycle.e2e-spec.ts`
- `openapi-contracts.json`

### frontend

- `apps/public-web/app/(marketing)/chuyen-de-nho/page.tsx`
- `apps/public-web/app/providers.tsx`
- `apps/public-web/app/sitemap.ts`
- `apps/public-web/components/common/section-heading.tsx`
- `apps/public-web/components/icons.tsx`
- `apps/public-web/components/stories/customer-stories.tsx`
- `apps/public-web/components/stories/featured-story.tsx`
- `apps/public-web/components/stories/stories-cta.tsx`
- `apps/public-web/components/stories/stories-discovery.tsx`
- `apps/public-web/components/stories/stories-hero.tsx`
- `apps/public-web/components/stories/stories-inspiration.tsx`
- `apps/public-web/components/stories/story-card.tsx`
- `apps/public-web/components/stories/story-category-tabs.tsx`
- `apps/public-web/components/stories/story-diy.tsx`
- `apps/public-web/components/stories/story-guides.tsx`
- `apps/public-web/components/stories/story-image.tsx`
- `apps/public-web/components/stories/story-link.tsx`
- `apps/public-web/components/stories/story-list.tsx`
- `apps/public-web/components/stories/story-needs.tsx`
- `apps/public-web/components/stories/story-newsletter.tsx`
- `apps/public-web/components/stories/story-quote.tsx`
- `apps/public-web/components/stories/story-save-button.tsx`
- `apps/public-web/components/stories/story-search.tsx`
- `apps/public-web/components/stories/story-topic.tsx`
- `apps/public-web/components/stories/wish-prompts.tsx`
- `apps/public-web/components/toaster.tsx`
- `apps/public-web/lib/api/map-story.ts`
- `apps/public-web/lib/hooks/use-saved-stories.ts`
- `apps/public-web/lib/hooks/use-story-filters.ts`
- `apps/public-web/lib/nav.ts`
- `apps/public-web/lib/queries/query-keys.ts`
- `apps/public-web/lib/queries/use-stories-overview.ts`
- `apps/public-web/lib/queries/use-story-articles.ts`
- `apps/public-web/lib/routes.ts`
- `apps/public-web/lib/story-filters.ts`
- `apps/public-web/lib/types/story.ts`
- `apps/public-web/test/section-heading.spec.tsx`
- `apps/public-web/test/stories-discovery.spec.tsx`
- `apps/public-web/test/stories-page.spec.tsx`
- `apps/public-web/test/stories-sections.spec.tsx`
- `apps/public-web/test/utils/story-fixtures.ts`
- `packages/api-client/src/content-client.ts`
- `packages/api-client/src/generated/schema.d.ts`
- `packages/api-client/src/index.ts`
- `packages/api-client/src/routes.ts`
- `packages/api-client/test/content-client.spec.ts`
- `packages/seo/src/build-metadata.ts`
- `packages/seo/test/build-metadata.spec.ts`
- `packages/validation/src/index.ts`
- `packages/validation/src/newsletter.ts`
- `packages/validation/test/newsletter.spec.ts`


## Git diff stat

### backend

```text
apps/api/test/auth-flow.e2e-spec.ts                |  4 +-
 apps/api/test/card-templates.e2e-spec.ts           |  2 +-
 apps/api/test/catalog-inactive-terms.e2e-spec.ts   |  2 +-
 apps/api/test/catalog.e2e-spec.ts                  |  2 +-
 apps/api/test/health.e2e-spec.ts                   |  2 +-
 apps/api/test/media-upload-flow.e2e-spec.ts        |  2 +-
 apps/api/test/oauth-flow.e2e-spec.ts               |  6 +-
 apps/api/test/openapi-contract.e2e-spec.ts         | 70 ++++++++++++++++++++++
 apps/api/test/products.e2e-spec.ts                 |  2 +-
 apps/api/test/rate-limit.e2e-spec.ts               |  2 +-
 apps/api/test/security-headers.e2e-spec.ts         |  2 +-
 apps/cli/src/commands/seed.command.ts              |  5 ++
 libs/modules/content/src/content.module.ts         | 47 +++++++++++++--
 libs/modules/content/src/public-api.ts             |  6 ++
 .../context/test/runtime-context.service.spec.ts   |  1 +
 .../observability/test/logger.module.spec.ts       |  6 +-
 .../test/http-context-lifecycle.e2e-spec.ts        |  2 +-
 openapi-contracts.json                             | 49 +++++++++++++--
 18 files changed, 187 insertions(+), 25 deletions(-)
```

### frontend

```text
apps/public-web/app/providers.tsx                  |  28 +---
 apps/public-web/app/sitemap.ts                     |   5 +
 .../components/common/section-heading.tsx          |  27 ++-
 apps/public-web/components/icons.tsx               |   1 +
 apps/public-web/lib/nav.ts                         |   4 +-
 apps/public-web/lib/queries/query-keys.ts          |   1 +
 apps/public-web/lib/routes.ts                      |   9 +
 packages/api-client/src/generated/schema.d.ts      | 183 +++++++++++++++++++++
 packages/api-client/src/index.ts                   |   1 +
 packages/api-client/src/routes.ts                  |   4 +
 packages/seo/src/build-metadata.ts                 |   7 +-
 packages/validation/src/index.ts                   |   1 +
 12 files changed, 237 insertions(+), 34 deletions(-)
```


## Validation

| Repository | Passed | Commands |
|---|---:|---|
| backend | Yes | lint=passed, typecheck=passed, test=passed, build=passed, test-architecture=passed, export-openapi=passed, migration-run=passed, migration-revert=passed, migration-run=passed, test-e2e=passed |
| frontend | Yes | lint=passed, typecheck=passed, test=passed, build=passed |

## Codex review

Full cycle-1 review completed across all seven required passes and all 104 inventoried paths. AC1-AC8, current-cycle deterministic validation, architecture, API compatibility, security/regression coverage and fresh live browser verification passed. The prior missing fidelity-matrix finding is resolved; no blocking or non-blocking defects were found. The implementation is technically ready for user acceptance.

- blocker: 0
- major: 0
- minor: 0
- note: 0

## Knowledge updates

- ai/repos/backend/api-rules.md — approved — Public content API contract for Chuyện để nhớ
- ai/repos/backend/database-rules.md — approved — Schema content ownership and invariants
- ai/repos/frontend/api-client-rules.md — approved — Content API client, story hooks and link helper
- ai/repos/frontend/ui-rules.md — approved — Device-local saved lists, toaster placement, editorial headings, unfinished features
- ai/repos/backend/source-map.md — approved — Source map of the content module
- ai/repos/frontend/source-map.md — approved — Source map of the Chuyện để nhớ page
- ai/repos/backend/testing.md — approved — HTTP test suites must hold one 127.0.0.1 port
- ai/repos/frontend/testing.md — approved — Fidelity comparison must be able to reject wrong and blank layouts

## Git

- Script/agent không ghi Git remote; thao tác Git local được phép.
- Branch/worktree local được quản lý theo scope; evidence gắn HEAD và source snapshot hiện hành.
- Task reopened tiếp tục dùng worktree đã đăng ký; script không tạo worktree mới.
- Developer chịu trách nhiệm kiểm tra diff và thực hiện Git flow của dự án.
