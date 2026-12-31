# Memories Backend Database Rules

- Database/ORM/version: PostgreSQL + TypeORM `^0.3.20`; `synchronize` tắt ở MỌI environment (kể cả test/e2e).
- Naming/index/constraint: tên cột/bảng snake_case (ví dụ `current_job_id`, `correlation_id`, `actor_id`); entity TypeORM đặt tại `libs/platform/database`-adjacent module hoặc `<module>/src/infrastructure/persistence/*.orm-entity.ts`.
- Schema ownership: không đặt table nghiệp vụ hoặc table hạ tầng trong `public`; mỗi bounded context/platform concern sở hữu schema riêng và entity phải khai báo cùng schema với migration. Hiện tại media dùng `media.assets`, transactional outbox cho worker dùng `background_jobs.outbox_messages`; tên index/constraint có prefix schema để tránh va chạm.
- Migration generation/run/rollback: qua `typeorm-ts-node-commonjs` chạy trực tiếp trên `libs/platform/database/src/data-source.ts` — `npm run migration:generate`, `migration:create`, `migration:run`, `migration:revert`, `migration:show`; migration file đặt tại `libs/platform/database/src/migrations/`.
- Transaction/isolation: `UnitOfWork.withTransaction()` (`TypeOrmUnitOfWork`) mở 1 `QueryRunner`/transaction, join ngầm qua `TypeOrmQueryRunnerContext` (`AsyncLocalStorage`) — repository tự phát hiện transaction đang mở thay vì nhận tham số truyền tay; isolation level dùng mặc định của Postgres/TypeORM (chưa cấu hình riêng).
- Soft delete/audit/multi-tenant: chưa triển khai trong dự án hiện tại (chưa có cột `deleted_at`, audit trail, hay tenant scoping nào).
- Thay đổi schema cho tính năng: `[BỔ SUNG THEO TÍNH NĂNG]`

## Runtime metadata and concurrency

- Property optional/union có thể bị `reflect-metadata` suy thành `Object`; khai báo `type` tường minh cho TypeORM column và Swagger property.
- Nest monorepo build với webpack bundle dependency vào `dist/apps/<app>/main.js`; runtime discovery không được dựa vào glob `dist/libs/**/*.orm-entity.js`. Dùng `autoLoadEntities`/DI graph; CLI migration chạy từ source vẫn dùng data source tường minh.
- Ambient transaction context phải dùng `AsyncLocalStorage`, không dùng mutable field trên singleton.
- Transition có concurrent writer dùng conditional `UPDATE ... WHERE` và kiểm tra affected rows. Khi cần xóa nullable column, dùng `null`; `undefined` nghĩa là bỏ field khỏi `SET`.
- Bọc resource trong `try/finally` ngay sau acquisition thành công, trước bước initialization tiếp theo có thể lỗi.

## Schema `orders`

- Module `orders` sở hữu schema `orders` (migration `CreateOrdersSchema`): `orders` (mã đơn unique, trạng thái = stage của bước hiện tại, liên hệ xác minh đã chuẩn hóa, tóm tắt thanh toán và giao hàng gồm địa chỉ chi tiết riêng tư) cùng các bảng con `order_items`, `order_item_attributes`, `order_steps`, `order_photos`, `order_updates`, `order_payment_transactions`, `order_shipment_events` (FK `ON DELETE CASCADE`, unique `(order_id, position)` cho collection có thứ tự).
- Thanh toán/giao hàng phục vụ tra cứu đang là read model trong `orders` vì module `payments`/`shipping` chưa có nghiệp vụ; khi tách context thật, chuyển dữ liệu qua migration và chỉ giữ ID tham chiếu.
- Tiền VND lưu `numeric(14,0)` (số nguyên đồng), map sang `number` bằng kiểm tra safe integer; không dùng float. `OrderRepository.save` thay thế toàn bộ aggregate và phải chạy trong `UnitOfWork.withTransaction`.
