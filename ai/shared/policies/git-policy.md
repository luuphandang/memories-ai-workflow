# Git Policy

## Quyền toàn hệ thống

- AI/script được đọc Git, fetch/clone, tạo branch/worktree, commit, merge/rebase và cài dependency local phục vụ task.
- Cấm push/force-push, tạo/xóa branch/tag trên remote, sửa cấu hình remote, URL rewrite hoặc dùng API/SSH/HTTP để thực hiện cùng tác dụng phụ.
- Không tự accept task. Reviewer giữ read-only để review độc lập.
- Không xóa/reset thay đổi không thuộc task. Nếu không chứng minh được dữ liệu an toàn, cần người phụ trách xác nhận thao tác phá hủy.
- Branch/worktree đã đăng ký là identity của task: đổi identity phải đăng ký lại và tạo evidence mới.

## Enforcement và giới hạn

`task_transactional` và subprocess helper đưa `ai/bin/guarded/git` lên PATH cho runner, agent, validation và dependency scripts. Guard cho phép Git local, chặn remote write/config và fail closed với command không nhận diện. Hook Claude kiểm tra thêm Git command trực tiếp, absolute executable và global options; không in command có thể chứa secret.

Đây là defense-in-depth cho command được điều phối, không phải sandbox chống agent có toàn quyền host. Absolute Git chạy trong script, thay PATH/environment, sửa guard hoặc gọi dịch vụ qua công cụ khác có thể vượt lớp này. Muốn enforcement chống bypass phải dùng credential chỉ đọc và/hoặc transport broker bên ngoài quyền agent. Không tự thay credential hay cấu hình remote để cài lớp này.

Legacy `task.yaml.git.allow_*` cho local operation được chấp nhận; flag bật remote write hoặc flag lạ bị từ chối. Task không được override lệnh cấm remote.

## Snapshot và tương thích

Local commit phải làm stale validation/review. Fingerprint v2 gồm HEAD và dirty content; inventory task gồm diff từ immutable registration base cùng untracked files. Evidence cũ phải chạy lại validation/review; không tự sửa artifact lịch sử.

Nhánh dài hạn của dự án là `master`; commit theo Conventional Commits và hook hiện có. Child task dùng branch local của parent, không cần push parent. Không vô hiệu hóa hook để làm commit pass.
