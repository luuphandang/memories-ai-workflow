# AI Control Plane

`ai/` là nguồn sự thật cho cách Claude, Codex và người dùng phối hợp. Source gốc nằm trong `apps/`; worktree nằm trong `worktrees/<JIRA-ID>/<repo-name>/`.

## Thành phần

| Thư mục | Mục đích |
|---|---|
| `agents/` | Vai trò và ranh giới của từng agent |
| `skills/` | Quy trình kỹ thuật tái sử dụng, reference và checker deterministic |
| `config/` | Cấu hình Claude Code và Codex |
| `shared/` | Policy, workflow, quality và glossary dùng chung |
| `repos/` | Kiến thức bền vững theo repository |
| `domains/example/` | Domain trung lập để sao chép cho tính năng thật |
| `tasks/` | Hồ sơ thực thi cố định theo Jira ID, gồm changes và acceptance |
| `indexes/` | Chỉ mục trạng thái được sinh tự động |
| `schemas/` | JSON Schema cho dữ liệu trao đổi/trạng thái |
| `templates/` | Mẫu task, acceptance và change cycle |
| `bin/` | Script điều phối và self-check |
| `runtime/` | Lock, log, session và cache cục bộ |
| `examples/` | Ví dụ epic → story → task và change cycle |

## Source of truth

1. Nguồn yêu cầu user: `worktrees/<ID>/docs/`; implementer chuẩn hóa thành
   `tasks/<ID>/{task.md,task.yaml,context.yaml}` và reviewer đối chiếu độc lập.
2. Yêu cầu thay đổi: `tasks/<ID>/changes/cycle-NNN/requirement-addendum.md`.
3. Context: `context.yaml`, `context.lock.json`.
4. Kế hoạch vertical slice: `execution-plan.json`.
5. Claude handoff: `implementation.json`.
6. Validation: `worktrees/<ID>/.ai/validation/`.
7. Codex review: `review.json`.
8. Nghiệm thu: `acceptance.yaml`.
9. Trạng thái: `state.yaml`.
10. Báo cáo: `final-report.md`.

Task không `completed` chỉ vì Codex pass; phải có user acceptance.

## Multi-agent coordination

Worktree writable có single-writer lease. Shared capability/resource phải được publish và
claim trước mutation; dependency phát hiện trong runtime được thêm vào execution plan bằng
versioned Plan Patch. Event JSONL là audit history, còn capability/dependency/resource graph
là projection có thể rebuild.

Task có dependency chưa ready có thể ở trạng thái `partially_blocked`: scheduler tiếp tục
slice độc lập và chỉ resume slice phụ thuộc khi capability/version đã sẵn sàng. Breaking
contract change làm confirmed consumer stale/revalidation-required theo impact graph.

Codex pass chỉ chứng minh review trên task snapshot. `ai integration validate` dựng clone tạm
trên exact target SHA, áp dụng task diff từ registered base và chạy combined validation; chỉ
manifest current có trạng thái `MERGE_READY`. Agent không tự merge/cherry-pick/rebase.

Skill lock dùng aggregate SHA-256 của `SKILL.md`, references, scripts và `agents/openai.yaml`; sửa bất kỳ file skill nào đều yêu cầu chạy lại `prepare-context`.

Chạy pipeline tự động bằng `./ai/bin/ai task run <ID>`. Command không tự accept và không thay
đổi requirement/max cycle. `review.max_fix_cycles` giới hạn số fix request thực tế; trường
`max_cycles` cũ vẫn được dùng làm fallback tương thích, không còn đếm delta/full review invocation.

## CodeGraph trong agent workflow

CodeGraph được nối động vào từng phiên Claude/Codex theo các worktree đã khóa trong
`context.lock.json`; mỗi repository có một MCP server `codegraph_<repo>`, tránh trỏ nhầm
graph khi task có nhiều repo. Cài CLI theo tài liệu CodeGraph, rồi chạy:

```bash
./ai/bin/ai task codegraph PROJ-1000 --init
./ai/bin/ai task prepare-context PROJ-1000
```

`AI_CODEGRAPH_MODE=optional` là mặc định: thiếu CLI/index thì agent fallback sang công cụ
khám phá thông thường. Dùng `required` ở môi trường muốn chặn prepare-context khi graph
không sẵn sàng, hoặc `off` để tắt. Trước khi khóa context, index hiện có được sync và
health-check; trạng thái được lưu tại `context.lock.json.codegraph`.

## Serena read-only và Caveman

Serena bổ sung tra cứu symbol trên source hiện hành. `prepare-context` tạo cấu hình riêng
cho mỗi registered worktree tại `worktrees/<TASK-ID>/.ai/serena/<repo>/`, rồi các entrypoint
Claude implement/Codex review gắn MCP `serena_<repo>`. Chỉ expose declaration,
implementation, reference, symbol overview và diagnostics; không expose editing, shell,
onboarding hoặc memory. CodeGraph vẫn được ưu tiên cho kiến trúc và impact analysis.

```bash
uv tool install -p 3.13 serena-agent
./ai/bin/ai task serena <TASK-ID> --health-check
./ai/bin/ai task prepare-context <TASK-ID>
```

`AI_SERENA_MODE=optional` mặc định: thiếu CLI thì fallback; `required` chặn nếu không
sẵn sàng; `off` ngắt MCP. `SERENA_COMMAND` cho phép chỉ định executable. Task có context
lock cũ cần chạy lại `prepare-context` để nhận Serena. Health-check có thể tạo `.serena/`
tạm thời; command dọn phần do lần kiểm tra tạo ra và từ chối repo đã có `.serena/`.

Caveman bọc command tại chính `run-claude` và `run-codex-review`; các runner vẫn quản lý
prompt, timeout, resume, output schema, log và acceptance gate. Workflow label là
`memories-<task-id>-implement` hoặc `memories-<task-id>-review`.

```bash
npm install -g @caveman-ai/cli
caveman setup --install
AI_CAVEMAN_MODE=required ./ai/bin/ai task implement <TASK-ID>
AI_CAVEMAN_MODE=required ./ai/bin/ai task review <TASK-ID>
```

`AI_CAVEMAN_MODE=auto` mặc định: dùng Caveman khi CLI có trên PATH, fallback về agent
trực tiếp khi thiếu. Native command `claude`/`codex` vẫn được bọc khi khai báo qua biến
môi trường; custom `CLAUDE_COMMAND`/`CODEX_COMMAND` giữ nguyên ở `auto`, bảo toàn test
fakes và wrapper nội bộ. `required` bọc cả custom command bằng `caveman run --` và chặn
khi thiếu CLI; `off` tắt. Executable có thể đổi qua `CAVEMAN_COMMAND`.

## Kiểm thử control plane

`./ai/bin/ai self-check --smoke` chạy pipeline mô phỏng trong workspace tạm, không gọi agent và không sửa task/worktree thật.

## Foundation: quyền, provenance và review coverage

AI/script được thao tác Git local, tạo worktree và cài dependency. Story/task dùng branch
local của parent, không cần publish parent lên remote. Git remote writes/configuration bị
chặn tại PATH guard của runner và hook Claude; xem giới hạn enforcement tại
[`shared/policies/git-policy.md`](shared/policies/git-policy.md). Claude nhận settings tường
minh, không chạy skip-permissions; commit hooks không bị tắt qua cấu hình dự án.

Mỗi invocation implement/review/consolidate tạo manifest
`worktrees/<ID>/.ai/metrics/runs/<run-id>.json`: runner package hash (kể cả code chưa commit),
CLI version nếu có, prompt/context/requirement/plan hash, skill lock, tool modes và source
snapshot. Model quan sát từ transport metadata được phân biệt với default trong repository;
không có metadata thì ghi `unknown`. Không probe custom CLI/wrapper bằng `--version`.
Event JSONL version 2 liên kết manifest qua `run_id` và có `event_id` để phát hiện bản ghi trùng.
Manifest còn `started` không có event hoàn tất là dấu hiệu run bị ngắt trước khi ghi metric,
không phải invocation thành công hoặc miễn phí.

`ai metrics <ID>` đọc cả event legacy. Metric thiếu trả `null`; `known_totals` chỉ là tổng
phần đã biết, `coverage` cho biết số event có dữ liệu. Đây là thay đổi có chủ đích với reader
cũ vốn giả định số luôn có mặt. Không suy tổng hóa đơn từ partial cost. Codex input đã gồm
cached input nên không cộng cache-read lần nữa; Claude dùng các bucket rời nhau. Cost vẫn
theo số CLI báo, chưa đối soát billing hoặc xác minh mọi CLI version có cùng semantics.

Inventory review do orchestrator sinh từ immutable task base + dirty/untracked paths.
Full và delta đều phải khai báo đủ exact changed-file inventory; delta chỉ thu hẹp các review
pass. Unchanged dependencies nằm ở risk/test evidence. Gate chạy lại khi report/accept,
chặn thiếu/trùng/sai repository/path và source drift trong review. Structural coverage không
chứng minh reviewer đã hiểu đúng mọi file; full review và user acceptance vẫn bắt buộc.

Fingerprint v2 thêm HEAD nên local commit làm stale evidence. Khi nâng cấp, không tự sửa
lock/evidence/task lịch sử: prepare-context để nhận skill hash mới, rồi tạo handoff/validation/
review mới theo lifecycle. Task reopened vẫn giữ registered identity. Branch đổi phải đăng ký
lại có chủ đích; không dùng re-registration để bỏ qua source diff.

Rollback control plane: phục hồi từng file từ snapshot local đã ghi trước thay đổi, bảo toàn
task/source/log và mọi edit sau snapshot; không dùng reset/clean toàn workspace. Sau rollback
phải kiểm tra lại context/skill/source freshness trước khi tiếp tục. Không tự merge/deploy.
