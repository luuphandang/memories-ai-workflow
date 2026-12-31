# Memories Backend Testing

- Framework: Jest (`ts-jest`) + `@nestjs/testing`.
- Unit/integration/e2e boundary: unit test nằm cạnh lib/module tại `<lib>/test/*.spec.ts`, chạy qua `npx jest`; e2e test nằm ở `apps/api/test/*.e2e-spec.ts`, chạy qua `npm run test:e2e` (config riêng `test/jest-e2e.json`), dựng thật 2 Nest application context (`api` + `worker`) cùng lúc.
- Fixture/factory: helper function khai báo trực tiếp trong từng file spec (ví dụ `recentJob()`, `fakeConfigService()`), chưa có shared fixture/factory library dùng chung toàn repo.
- Database test strategy: e2e test chạy migration thật (`npm run migration:run`) lên 1 Postgres container throwaway (docker-compose test), không mock ORM; unit test mock repository ở boundary port/interface.
- Mock policy: unit test mock tại boundary port (repository, `BackgroundJobPublisher`, `RealtimePublisher`, v.v.), không mock nội bộ domain/use case; e2e test KHÔNG mock hạ tầng — Postgres/Redis/MinIO đều là container thật, xác nhận hành vi shutdown/timeout/lỗi thật thay vì giả lập.
- Command theo phạm vi: `npm test` (toàn bộ unit), `npx jest <path>` (1 file/suite), `npm run test:e2e` (e2e), `npm run test:architecture` (`depcruise`, kiểm tra module boundary), `npm run typecheck`, `npm run lint`.
- Test bắt buộc cho tính năng hiện tại: `[BỔ SUNG THEO TÍNH NĂNG]`

## Bootstrap parity

Nest application tạo bởi `Test.createTestingModule().createNestApplication()` không tự nhận global prefix, validation pipe hay exception filter từ `main.ts`. Test/e2e và script OpenAPI phải gọi cùng hàm bootstrap dùng chung (`configureApp()` hoặc tương đương) trước khi gửi request/tạo document. Mọi cron publisher phải có handler đăng ký và ít nhất một integration path thực sự invoke luồng publish.

## Điều kiện tiên quyết của `npm run test:e2e`

- Chạy theo đúng thứ tự CI (`.github/workflows/ci.yml`): `npm run migration:run` → `npm run db:seed` → `npm run test:e2e`. Một số suite có sẵn (`apps/api/test/catalog-seed-convergence.e2e-spec.ts`, `apps/cli/test/cli-runner.audit-persistence.e2e-spec.ts`) giả định dữ liệu seed đã tồn tại; trên database chưa seed, các suite `auth-flow`/`media-upload-flow` tạo role trước mà không có system actor nên `created_by` của role là `NULL` và các suite trên thất bại.
- Khi tạo lại lifecycle migration trên database dùng chung của task, revert toàn bộ migration (về schema rỗng) rồi chạy lại theo thứ tự trên; `migration:revert` một lần chỉ revert migration mới nhất.
