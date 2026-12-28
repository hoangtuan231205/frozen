# QUẢN LÝ VÀ PHÂN CÔNG CÔNG VIỆC (TASKS)

> **Cập nhật lần cuối:** 2026-12-16  
> **Tài liệu liên quan:** [../AGENTS.md](../AGENTS.md) | [PROJECT.md](./PROJECT.md) | [ARCHITECTURE.md](./ARCHITECTURE.md) | [PROGRESS.md](./PROGRESS.md) | [BUGS.md](./BUGS.md) | [AI_ROLES.md](./AI_ROLES.md)

---

## 1. Quy ước quản trị nhiệm vụ & khóa phạm vi (Task Governance)

- **Trạng thái:** `Todo` | `In Progress` | `Review` | `Done` | `Blocked`
- **Ưu tiên:** `Critical` | `High` | `Medium` | `Low`
- **Nguyên tắc một tác nhân chính (Single-Owner Rule):**
  - Tại một thời điểm, mỗi `TASK-xxx` chỉ được gán cho **duy nhất một `Assigned Agent`** chịu trách nhiệm chính.
  - Khi bắt đầu nhận task, AI phải cập nhật `Status = In Progress`, `Assigned Agent`, `Git Branch / Worktree`, `Locked Scope`, `Started At`, `Last Updated` trước khi sửa file đầu tiên.
- **Chế độ làm việc & chống xung đột `Locked Scope`:**
  - Hệ thống chỉ áp dụng 2 chế độ: **`SINGLE_AGENT`** (mặc định — 1 AI thực hiện trọn vẹn, không bắt buộc file bàn giao trung gian) và **`DEV_REVIEW`** (chỉ kích hoạt khi Project Owner yêu cầu — 2 AI độc lập **AI Developer** + **AI Reviewer**). **Cấm** dùng Multi-Agent tự động, `/team`, spawn subagent hoặc tạo hệ thống điều phối Agent.
  - **Cấm triển khai song song** hai nhiệm vụ có đường dẫn trong `Locked Scope` chồng lấn nhau (ví dụ: `TASK-002` và `TASK-001` đều chạm vào `task/.../users/**` nên bắt buộc thực hiện **tuần tự**).
  - Không được chỉnh sửa file nằm ngoài `Locked Scope` đã đăng ký. Nếu phát sinh cần sửa file ngoài phạm vi, phải dừng lại kiểm tra xung đột với task khác và cập nhật `Locked Scope` sau khi thống nhất.
  - Khi chạy theo chế độ **`DEV_REVIEW`**: Developer ghi bàn giao vào `docs/handoffs/TASK-xxx-DEV.md` và là **tác nhân duy nhất** chỉnh sửa source code cũng như cập nhật 4 file tổng hợp (`TASKS.md`, `PROGRESS.md`, `BUGS.md`, `CHANGELOG.md`); Reviewer chỉ đọc và ghi kết quả review vào `docs/handoffs/TASK-xxx-REVIEW.md` (tối đa 2 vòng review/task; chi tiết tại [AI_ROLES.md](./AI_ROLES.md)).
- **Quyền phê duyệt:** Các mốc nhạy cảm (khởi tạo Git baseline, thay đổi cấu trúc bảo mật/JWT, chạy Flyway migration, merge/push/deploy) bắt buộc có phê duyệt từ **Project Owner**.

---

## 2. Thứ tự triển khai chuẩn (Đã rà soát loại trừ xung đột phạm vi)

```text
Bước 1 — Bảo vệ thông tin nhạy cảm (Cấu hình & Tài liệu):
  TASK-003 (Tách biến môi trường DB/secret, tạo .env.example; tài liệu docs/ đã rà soát sạch secret)
      ↓ (Bắt buộc hoàn tất trước khi tạo Git commit để không lộ mật khẩu vào lịch sử Git)

Bước 2 — Khởi tạo Git Baseline (Cần phê duyệt Project Owner):
  TASK-004 (Khởi tạo Git + .gitignore chuẩn + baseline commit)
      ↓

Bước 3 — Đồng bộ tài liệu & quy tắc AI:
  TASK-112 (Đã hoàn tất: AGENTS.md gốc, .clinerules/, FRONTEND_GUIDELINES.md, đồng bộ HTX-FE/AGENTS.md & README.md, nâng cấp docs/)
      ↓

Bước 4 — Kiểm thử Baseline (Thiết lập mốc kiểm chứng trước khi refactor bảo mật):
  TASK-011 (Chạy trọn bộ 16 file test Backend gồm Integration Tests + FE typecheck/lint/build; xác minh V8 trên DB local)
      ↓

Bước 5 — Xử lý lỗi Critical về UserController, Xác thực & Phân quyền (CHẠY TUẦN TỰ — KHÔNG SONG SONG):
  TASK-002 (Vá lộ User.password + DTO UserResponse + phân quyền /api/users/**)
      ↓ (Locked Scope chồng lấn trên task/.../users/** nên bắt buộc xong TASK-002 trước)
  TASK-001 (Triển khai Spring Security + JWT thay thế header X-Auth-User-Id ở BE & FE)
      ↓

Bước 6 — Chuẩn hóa Flyway Migration (Có Backup, Audit Schema & Rollback trước khi chạy):
  TASK-005 (Backup DB -> Audit schema & V2..V10 -> Thử nghiệm trên DB clone -> Tích hợp Flyway -> Rollback plan)
      ↓

Bước 7 — Kiểm thử hồi quy toàn hệ thống (Full Regression):
  TASK-009 (Full Regression 100% BE Unit + Integration + Thiết lập bộ kiểm thử tự động FE)
      ↓

Bước 8 — Hoàn thiện tính năng còn thiếu & tối ưu (Có thể chạy độc lập nếu không chồng lấn Locked Scope):
  TASK-006 (Tối ưu thống kê Sản phẩm & Gian hàng Admin lên server-side)
  TASK-007 (Hoàn thiện Quên mật khẩu & Đặt lại mật khẩu)
  TASK-008 (Chốt phạm vi & xử lý Quản lý Vai trò / Nhóm quyền — cần quyết định PO)
  TASK-010 (Dọn dead code tồn dư & rà soát quy tắc email @gmail.com)
```

---

## 3. Danh sách nhiệm vụ Backlog (Sắp xếp theo thứ tự triển khai)

<a id="task-003"></a>
### TASK-003 — Bảo vệ thông tin nhạy cảm, tách biến môi trường & tắt `show-sql` ở production
- **Ưu tiên:** `High` | **Trạng thái:** `Done`
- **Assigned Agent:** `AI DevOps` | **Reviewer:** `AI Tech Lead`
- **Git Branch / Worktree:** `main` (commit `350259e`) + cập nhật `spring.config.import` nạp `.env` trên `feat/task-001-spring-security-jwt`
- **Locked Scope (Quyền chỉnh sửa):** `task/src/main/resources/application*.properties`, `.env.example`, `.gitignore`
- **Started At:** `2026-12-14` | **Last Updated:** `2026-12-14`
- **Phụ thuộc:** Phê duyệt của Project Owner *(đã duyệt)* | **Liên quan lỗi:** [BUG-004](./BUGS.md#bug-004)
- **Blocked Reason:** `Không`
- **Test Evidence:** Đã sao lưu `application.properties.bak`, tách biến môi trường & `.env.example`, cấu hình `.env*` + `!.env.example`, bổ sung `spring.config.import=optional:file:.env[.properties],optional:file:../.env[.properties]` và `spring.config.import=` cho test H2; BE 91/91 tests pass.
- **Handoff Notes:** File `.env` cục bộ nằm tại `HTX/.env` (gitignored, tuyệt đối không commit).

---

<a id="task-004"></a>
### TASK-004 — Khởi tạo Git Baseline Repository chuẩn & quy ước nhánh
- **Ưu tiên:** `High` | **Trạng thái:** `Done`
- **Assigned Agent:** `AI DevOps` | **Reviewer:** `AI Tech Lead` & `Project Owner`
- **Git Branch / Worktree:** `main` (commit `350259e`)
- **Locked Scope (Quyền chỉnh sửa):** `.gitignore`, cấu hình `.git`
- **Started At:** `2026-12-14` | **Last Updated:** `2026-12-14`
- **Phụ thuộc:** `TASK-003` + Phê duyệt của Project Owner *(đã duyệt)* | **Liên quan lỗi:** [BUG-005](./BUGS.md#bug-005)
- **Blocked Reason:** `Không`
- **Test Evidence:** Monorepo `HTX/` đã khởi tạo thành công với baseline commit `350259e`, `.gitignore` loại trừ `.env*` (giữ `!.env.example`), `uploads/`, `target/`, `node_modules/`, `dist/`.
- **Handoff Notes:** Hiện có 2 nhánh cục bộ `fix/task-002-user-dto-and-access-control` và `feat/task-001-spring-security-jwt` chưa merge vào `main` (chờ PO phê duyệt merge).

---

<a id="task-011"></a>
### TASK-011 — Kiểm thử Baseline toàn hệ thống trước khi refactor bảo mật
- **Ưu tiên:** `High` | **Trạng thái:** `Done`
- **Assigned Agent:** `AI QA Tester` / AI chính | **Reviewer:** `AI Tech Lead`
- **Git Branch / Worktree:** `feat/task-001-spring-security-jwt`
- **Locked Scope (Quyền chỉnh sửa):** `docs/PROGRESS.md`, `docs/BUGS.md`, cập nhật `ProductMediaAndRichTextTests.java` (1 test rollback lỗi thời do `V10`)
- **Started At:** `2026-12-14` | **Last Updated:** `2026-12-14`
- **Phụ thuộc:** `TASK-004` | **Liên quan lỗi:** [BUG-S01](./BUGS.md#bug-s01), [BUG-S02](./BUGS.md#bug-s02)
- **Blocked Reason:** `Không`
- **Test Evidence:** Chạy thực tế toàn bộ 18 class test Backend: **60/60 Unit Tests pass** + **31/31 Integration Tests (`@SpringBootTest` + H2) pass** (tổng **91/91 pass**). Frontend: `npm run typecheck` (0 lỗi), `npm run lint` (0 lỗi), `npm run build` (`✓ built in 33.32s`). Lưu ý: trạng thái `V8` trên PostgreSQL cục bộ (`BUG-S02`) vẫn cần kiểm tra trực tiếp trên DB trước `TASK-005`.
- **Handoff Notes:** `BUG-S01` đã được đóng; tiếp tục theo dõi `BUG-S02` khi thực hiện `TASK-005`.

---

<a id="task-002"></a>
### TASK-002 — Tách DTO cho `UserController` và bổ sung kiểm tra quyền trên `/api/users/**`
- **Ưu tiên:** `Critical` | **Trạng thái:** `Review`
- **Assigned Agent:** `AI Backend Developer` | **Reviewer:** `Project Owner`
- **Git Branch / Worktree:** `fix/task-002-user-dto-and-access-control` (commit `da24441`, đã tích hợp vào `feat/task-001-spring-security-jwt`)
- **Locked Scope (Quyền chỉnh sửa):** `task/src/main/java/com/example/task/users/**`, `task/src/test/java/com/example/task/users/**`
- **Started At:** `2026-12-14` | **Last Updated:** `2026-12-16`
- **Phụ thuộc:** `TASK-011` | **Liên quan lỗi:** [BUG-002](./BUGS.md#bug-002), [BUG-003](./BUGS.md#bug-003)
- **Blocked Reason:** `BUG-R14`. API hồ sơ với ID đã xóa hoặc không tồn tại trả 500. Chờ Project Owner nghiệm thu phần còn lại.
- **Test Evidence:** `UserControllerSecurityTest` **7/7 pass**. QA trên `0d886b3` xác nhận Admin đọc/sửa/khóa/mở khóa/xóa tài khoản QA, DTO không có `password`, Customer bị chặn truy cập chéo và tài khoản đã xóa không lấy được token. Tra cứu chi tiết ID vắng mặt chưa đạt. [Bảng nghiệm thu runtime](./PROGRESS.md#task-001-runtime-qa)
- **Handoff Notes:** Trạng thái `Review` giữ riêng cho chất lượng DTO, phân quyền và xử lý phản hồi của User API trên revision tích hợp.

---

<a id="task-001"></a>
### TASK-001 — Chuẩn hóa xác thực JWT & Spring Security Filter Chain
- **Ưu tiên:** `Critical` | **Trạng thái:** `Review`
- **Assigned Agent:** AI Developer *(tiếp nhận ổn định hóa sau Multi-Agent)* | **Reviewer:** `AI Reviewer độc lập (DEV_REVIEW)` & `Project Owner`
- **Git Branch / Worktree:** `feat/task-001-spring-security-jwt`
- **Locked Scope (Quyền chỉnh sửa):** `task/pom.xml`, `task/src/main/java/com/example/task/config/security/**`, `task/src/main/java/com/example/task/users/**`, `task/src/main/resources/application.properties`, `task/src/test/resources/application.properties`, `task/src/test/java/com/example/task/users/controller/UserControllerSecurityTest.java`, `task/src/test/java/com/example/task/ProductMediaAndRichTextTests.java`, `HTX-FE/src/lib/apiClient.ts`, `HTX-FE/src/features/auth/**`, `HTX-FE/src/features/stores/services/store.service.ts`, `HTX-FE/src/features/cooperatives/services/cooperative.service.ts`, `HTX-FE/src/features/products/{hooks/useProducts.ts,services/product.service.ts}`, `HTX-FE/src/features/{profile,admin-users}/services/*.ts`
- **Locked Scope mở rộng theo phê duyệt Project Owner (2026-12-16):**
  - `task/src/main/java/com/example/task/products/controller/ProductController.java`, `task/src/main/java/com/example/task/products/controller/ProductImageController.java`, `task/src/main/java/com/example/task/products/service/ProductService.java`, `task/src/main/java/com/example/task/products/dto/request/ProductRequest.java`
  - `task/src/main/java/com/example/task/media/controller/MediaController.java`, `task/src/main/java/com/example/task/reviews/controller/ReviewController.java`, `task/src/main/java/com/example/task/reviews/service/ReviewService.java`, `task/src/main/java/com/example/task/reviews/dto/request/ReviewRequest.java`
  - `task/src/test/java/com/example/task/ProductModerationIntegrationTests.java`, `task/src/test/java/com/example/task/config/security/JwtServiceAndFilterTest.java`, `HTX-FE/src/features/reviews/services/review.service.ts`, `docs/product-rich-text-api.md`, `docs/product-moderation-api.md`
  - **Đối chiếu xung đột:** Không có file mở rộng trùng với task đang `In Progress` hoặc `Review`. Phạm vi test tổng quát của `TASK-009` trùng hai file test mới nhưng task đó đang `Todo`. Phần phạm vi Users đã tích hợp từ `TASK-002` giữ nguyên; không triển khai song song.
- **Started At:** `2026-12-14` | **Last Updated:** `2026-12-16`
- **Phụ thuộc:** `TASK-002` | **Liên quan lỗi:** [BUG-001](./BUGS.md#bug-001), [BUG-003](./BUGS.md#bug-003), `BUG-R06` đến `BUG-R13`
- **Blocked Reason:** Chưa xác nhận file tải xuống lưu và mở thành công từ trình duyệt. Hạng mục xóa đính kèm chat đã gửi chưa đạt (`BUG-R15`), chờ Project Owner xác nhận phạm vi khi nghiệm thu.
- **Test Evidence:** Dùng lại BE **100/100 pass** và FE typecheck/build pass trên `0d886b3`, lint 0 lỗi và 5 cảnh báo sẵn có. QA bổ sung runtime Admin, HTX, Customer, COD, SSE, thao tác xóa liên module và kiểm tra schema-only của PostgreSQL dev. [Bảng nghiệm thu runtime](./PROGRESS.md#task-001-runtime-qa)
- **Handoff Notes:** Project Owner đã chấp thuận mã nguồn và bảo mật trong Locked Scope trên `0d886b34defa02bbe580a6ff7158399c9afa420a`. DEV_REVIEW kết thúc ở vòng 2/2. Giữ `Review` trong giai đoạn QA và nghiệm thu runtime. Ba khoản nợ kỹ thuật được theo dõi tại `TASK-009`.

---

<a id="task-005"></a>
### TASK-005 — Chuẩn hóa Flyway Migration an toàn (kèm Backup, Audit Schema & Rollback)
- **Ưu tiên:** `High` | **Trạng thái:** `Todo`
- **Assigned Agent:** `AI Backend Developer` *(phối hợp `AI DevOps`)* | **Reviewer:** `AI Tech Lead`
- **Git Branch / Worktree:** `chore/task-005-flyway-migration`
- **Locked Scope (Quyền chỉnh sửa):** `task/pom.xml`, `task/src/main/resources/application*.properties`, `task/src/main/resources/db/migration/**`
- **Started At:** `Chưa bắt đầu` | **Last Updated:** `2026-12-14`
- **Phụ thuộc:** `TASK-001` *(tránh chồng lấn `task/pom.xml`)* + `TASK-011` + Phê duyệt của Project Owner | **Liên quan lỗi:** [BUG-006](./BUGS.md#bug-006), [BUG-S02](./BUGS.md#bug-s02)
- **Blocked Reason:** Cần Project Owner phê duyệt thêm dependency Flyway và phê duyệt cửa sổ bảo trì/backup trước khi thao tác trên DB đang chạy.
- **Mô tả & Quy trình bắt buộc 5 bước (KHÔNG ĐƯỢC BỎ QUA):**
  1. **Sao lưu bắt buộc (Backup):** Chạy `pg_dump -Fc` tạo bản backup toàn bộ database `HTX` (schema + data) và kiểm tra file backup có thể khôi phục được.
  2. **Kiểm tra schema hiện tại (Schema Audit):** So sánh toàn bộ bảng, cột, index, constraint `CHECK`/`UNIQUE`/`FK`, cột generated (`orders.total_amount`) hiện có trong PostgreSQL với 22 JPA Entity hiện tại và bảng lịch sử `order_delivery_verifications`.
  3. **Xác minh các migration đã áp dụng:** Kiểm tra chính xác trạng thái từng file `V2`, `V5`, `V6`, `V7`, `V8`, `V9`, `V10` trên DB hiện hành (cột/index/constraint đã tồn tại chưa, bản ghi `PENDING` trong `order_delivery_verifications` đã thu hồi chưa).
  4. **Chốt chiến lược Baseline & thử nghiệm trên DB clone:** **KHÔNG mặc định đặt `baseline-version=10`** khi chưa có kết quả đầy đủ từ bước 2 và bước 3. Chỉ chọn mốc `baseline-version` tương ứng đúng với trạng thái thực tế đã xác minh (và xử lý mọi migration còn thiếu như `V8` nếu chưa chạy, đồng thời chuẩn bị đường dẫn khởi tạo sạch cho DB mới). Chạy thử với `spring.jpa.hibernate.ddl-auto=validate` trên bản sao DB (clone) trước.
  5. **Chuẩn bị phương án Rollback:** Ghi rõ kịch bản khôi phục từ file `pg_dump` và script hoàn tác nếu phát hiện sai lệch schema/checksum; chỉ áp dụng lên DB chính sau khi DB clone pass 100% và được Project Owner phê duyệt.
- **Tiêu chí nghiệm thu:**
  - Có báo cáo đối chiếu schema + xác minh từng migration `V2..V10` + bản backup đã kiểm chứng.
  - Chiến lược `baseline-version` có căn cứ trực tiếp từ kết quả audit, không giả định mặc định.
  - Khởi động thành công với `spring.jpa.hibernate.ddl-auto=validate` trên cả DB clone (có sẵn dữ liệu) lẫn DB trắng mà không mất dữ liệu và không lỗi Flyway checksum.
- **Test Evidence:** `Chưa thực hiện`
- **Handoff Notes:** Tuyệt đối không dùng `flyway clean`, không `DROP TABLE` và không chạy trực tiếp lên DB chính khi chưa test trên DB clone.

---

<a id="task-009"></a>
### TASK-009 — Kiểm thử hồi quy toàn hệ thống, kiểm thử bảo mật & thiết lập test tự động Frontend
- **Ưu tiên:** `High` | **Trạng thái:** `Todo`
- **Assigned Agent:** `AI QA Tester` *(chưa gán phiên cụ thể)* | **Reviewer:** `AI Tech Lead`
- **Git Branch / Worktree:** `test/task-009-full-regression-and-security`
- **Locked Scope (Quyền chỉnh sửa):** `task/src/test/**`, `HTX-FE/package.json` *(chỉ khi PO duyệt cài test runner)*, `HTX-FE/src/**/*.test.ts(x)`, `docs/handoffs/TASK-009.md` *(hoặc `docs/PROGRESS.md`, `docs/BUGS.md` khi làm đơn lẻ)*
- **Started At:** `Chưa bắt đầu` | **Last Updated:** `2026-12-14`
- **Phụ thuộc:** `TASK-001`, `TASK-002`, `TASK-005` | **Liên quan lỗi:** [BUG-S01](./BUGS.md#bug-s01)
- **Blocked Reason:** Chờ hoàn tất chuỗi cứng hóa bảo mật & Flyway (`TASK-002` → `TASK-001` → `TASK-005`) và phê duyệt cài Vitest/Playwright cho FE (nếu dùng).
- **Mô tả:** Chạy kiểm thử hồi quy 100% Backend (Unit + Integration), thực thi bộ kiểm thử bảo mật & đồng thời bắt buộc, và thiết lập bộ unit/smoke test Frontend cho các hàm thuần, Zod schema và luồng trọng yếu.
- **Tiêu chí nghiệm thu (Bắt buộc bao phủ các hạng mục bảo mật & đồng thời):**
  - 100% test Backend pass, không còn test bị skip/lỗi H2.
  - **IDOR:** Đã kiểm thử chặn truy cập/sửa/xóa trái phép đơn hàng, tranh chấp, hội thoại chat, địa chỉ, sản phẩm, báo cáo thống kê của user/HTX khác.
  - **XSS:** Đã kiểm thử payload độc hại trong mô tả sản phẩm Rich Text (Jsoup ở BE + DOMPurify ở FE), tên sản phẩm, đánh giá và tin nhắn chat.
  - **CSRF & CORS:** Đã kiểm thử cấu hình CORS (không mở `*` kèm credentials) và bảo vệ CSRF phù hợp với cơ chế token đã chọn ở `TASK-001` (đặc biệt nếu dùng Cookie).
  - **Rate Limiting:** Đã kiểm thử giới hạn tần suất gửi tin nhắn/lời nhắc xác nhận (`ChatRateLimiter`), yêu cầu liên hệ (`ContactRequestService`), và đăng nhập/quên mật khẩu (khi triển khai).
  - **Quyền truy cập file upload:** Đã kiểm thử kiểm soát truy cập đối với `/uploads/**`, hồ sơ pháp nhân HTX (`verification_file_url`), file đính kèm chat (`/api/chat/attachments/{id}/download`) và bằng chứng tranh chấp (chặn path traversal, chặn tải trái phép tệp riêng tư).
  - **Bảo vệ dữ liệu cá nhân (PII):** Xác nhận API công khai, API thống kê và log không rò rỉ mật khẩu, SĐT/địa chỉ cá nhân không cần thiết hay tài liệu pháp nhân HTX.
  - **Race condition tồn kho & tạo đơn hàng trùng lặp:** Kiểm thử nhiều request đồng thời mua vượt tồn kho (khóa/trigger SQLSTATE `P0001`) và gửi trùng request tạo đơn hàng / xác nhận COD (chống tạo đơn đúp hoặc ghi nhận doanh thu trùng).
  - Bộ test Frontend chạy tự động được qua npm script và có bằng chứng pass ghi vào `docs/PROGRESS.md`.
- **Test Evidence:** `Chưa thực hiện`
- **Handoff Notes:** Cập nhật lại đầy đủ các cột `Unit Tested`, `Integration Tested`, `E2E Tested` trong `docs/PROGRESS.md` sau khi hoàn thành.
- **Backlog kỹ thuật từ TASK-001 & TASK-007 (trạng thái mở):**
  1. `BUG-R13` · Medium: đưa các lời gọi trực tiếp còn lại trong category, chat và HTX analytics qua xử lý 401 nhất quán.
  2. Low: `POST /api/products/import` trả 200 với lỗi theo dòng cho tài khoản sai quyền. Rà soát việc trả 403 trước khi xử lý workbook.
  3. Low: xóa số điện thoại trên giao diện gửi `phone: null` nhưng API giữ số cũ. Đồng bộ quy ước bỏ qua trường, đặt rỗng và xóa giữa FE/BE.
  4. `TASK007-O2` · Low (từ `TASK-007`): chuẩn hóa ràng buộc trùng email không phân biệt chữ hoa/thường toàn hệ thống (dữ liệu legacy/đăng ký) và bổ sung kiểm tra giới hạn 72 byte BCrypt ở luồng đăng ký mới nếu PO yêu cầu; đồng thời bổ sung kiểm thử runtime E2E trên trình duyệt + PostgreSQL cô lập + SMTP thật cho luồng Quên mật khẩu & Xác minh email.

---

<a id="task-006"></a>
### TASK-006 — Tối ưu hiệu năng trang Thống kê Sản phẩm & Gian hàng Admin (Server-side Aggregation)
- **Ưu tiên:** `Medium` | **Trạng thái:** `Todo`
- **Assigned Agent:** `AI Backend Developer` *(giai đoạn BE)* → `AI Frontend Developer` *(giai đoạn FE)* | **Reviewer:** `AI Tech Lead`
- **Git Branch / Worktree:** `perf/task-006-admin-product-store-stats`
- **Locked Scope:** `task/src/main/java/com/example/task/statistics/**`, `HTX-FE/src/features/statistics/hooks/useProductStatistics.ts`, `useStoreStatistics.ts`, `HTX-FE/src/features/statistics/pages/ProductStatisticsPage.tsx`, `StoreStatisticsPage.tsx`
- **Started At:** `Chưa bắt đầu` | **Last Updated:** `2026-12-14`
- **Phụ thuộc:** `TASK-001` (để dùng cơ chế xác thực mới) | **Liên quan lỗi:** [BUG-007](./BUGS.md#bug-007)
- **Blocked Reason:** `Không`
- **Mô tả:** Thay thế việc tải `size=1000` (bị Backend cắt còn 100) và bắn N+1 request `fetchProductRatingSummary(p.id)` trên `useProductStatistics.ts` & `useStoreStatistics.ts` bằng API tổng hợp trực tiếp từ Backend/DB.
- **Tiêu chí nghiệm thu:**
  - Trang `/admin/statistics/products` và `/admin/statistics/stores` chỉ gọi <= 2 API tổng hợp, không còn N+1 HTTP calls.
  - Số liệu phản ánh đầy đủ 100% sản phẩm & HTX trong DB (không bị cắt ở 100 bản ghi).
- **Test Evidence:** `Chưa thực hiện`
- **Handoff Notes:** Tái sử dụng hoặc mở rộng `SalesStatisticsController`, tránh tạo controller trùng chức năng.

---

<a id="task-007"></a>
### TASK-007 — Hoàn thiện luồng Quên mật khẩu & Đặt lại mật khẩu
- **Ưu tiên:** `Medium` | **Trạng thái:** `Review`
- **Working Mode:** `DEV_REVIEW` | **Assigned Agent:** `Antigravity` | **Reviewer:** `Codex`
- **Git Branch / Worktree:** `feat/task-007-password-reset` *(rẽ từ `42d8668` trên `feat/task-001-spring-security-jwt`; source baseline `0d886b3`)*
- **Locked Scope (Quyền chỉnh sửa — đã mở rộng theo phê duyệt Project Owner vòng 2 ngày 2026-12-16):**
  - Backend (Password Reset, Email Verification, JWT, Mass Assignment, Lock Ordering, Rate Limit): `task/pom.xml`, `task/src/main/resources/{application.properties,application-prod.properties}`, `task/src/test/resources/application.properties`, `.env.example`, `task/src/main/resources/db/migration/{V12__password_reset_otp_and_token_version.sql,V13__email_verification_and_security_hardening.sql}`, `task/src/main/java/com/example/task/enums/PasswordResetRequestStatus.java`, `task/src/main/java/com/example/task/users/entity/{User.java,PasswordResetRequest.java,EmailVerificationSession.java}`, `task/src/main/java/com/example/task/users/repository/{UserRepository.java,PasswordResetRequestRepository.java,EmailVerificationSessionRepository.java}`, `task/src/main/java/com/example/task/users/dto/{PasswordResetDtos.java,EmailVerificationDtos.java,response/UserResponse.java,response/AuthLoginResponse.java}`, `task/src/main/java/com/example/task/users/service/{UserService.java,PasswordResetService.java,PasswordResetRateLimiter.java,PasswordResetMailSender.java,SmtpPasswordResetMailSender.java,PasswordResetCleanupJob.java,EmailVerificationService.java,PasswordResetMailDispatchEvent.java,PasswordResetMailAsyncListener.java,UserCredentialsChangedEvent.java}`, `task/src/main/java/com/example/task/users/controller/{UserController.java,PasswordResetController.java,EmailVerificationController.java}`, `task/src/main/java/com/example/task/config/security/{JwtService.java,JwtAuthenticationFilter.java,SecurityConfig.java}`, `task/src/main/java/com/example/task/TaskApplication.java`
  - Backend (SSE Revocation — `TASK007-O1`): `task/src/main/java/com/example/task/notifications/service/{RealtimeTokenService.java,RealtimeNotificationPublisher.java}`, `task/src/main/java/com/example/task/notifications/controller/NotificationController.java`
  - Backend Tests: `task/src/test/java/com/example/task/users/**`, `task/src/test/java/com/example/task/config/security/JwtServiceAndFilterTest.java`, `task/src/test/java/com/example/task/notifications/**`, `task/src/test/java/com/example/task/CooperativeApprovalTests.java`, `task/src/test/java/com/example/task/CooperativeRegistrationTests.java`
  - Frontend: `HTX-FE/src/types/common.types.ts`, `HTX-FE/src/features/auth/context/{passwordResetStore.ts,PasswordResetContext.tsx}`, `HTX-FE/src/features/auth/schemas/auth.schema.ts`, `HTX-FE/src/features/auth/services/auth.service.ts`, `HTX-FE/src/features/auth/components/EmailVerificationCard.tsx`, `HTX-FE/src/features/auth/pages/{ForgotPasswordPage.tsx,ResetPasswordPage.tsx,LoginPage.tsx,RegisterPage.tsx,HTXRegistrationSuccessPage.tsx}`, `HTX-FE/src/features/profile/components/ProfileForm.tsx`, `HTX-FE/src/layouts/AuthLayout.tsx`
  - Tài liệu tổng hợp & handoff: `docs/TASKS.md`, `docs/PROGRESS.md`, `docs/BUGS.md`, `docs/CHANGELOG.md`, `docs/handoffs/TASK-007-DEV.md`
- **Started At:** `2026-12-16` | **Last Updated:** `2026-12-16`
- **Phụ thuộc:** `TASK-001` / `TASK-002` *(đã được PO phê duyệt mở lại từ revision `0d886b3` theo phương án A)* | **Liên quan lỗi:** [BUG-008](./BUGS.md#bug-008)
- **Blocked Reason:** Chờ Codex review độc lập vòng 2/2 (tối đa 2 vòng).
- **Mô tả:** Xây dựng luồng tự phục vụ Quên mật khẩu & Đặt lại mật khẩu qua OTP 6 chữ số gửi email (SMTP/Spring Mail), xác minh quyền sở hữu email (`email_verified_at` + OTP đăng ký & xác minh trong Hồ sơ), reset token ngắn hạn dùng một lần lưu thuần RAM (FE), hash OTP bằng HMAC-SHA256 có domain tách biệt, rate-limit giới hạn bộ nhớ theo IP trước email, gửi email bất đồng bộ sau commit (`AFTER_COMMIT`), vô hiệu hóa JWT cũ (`token_version` + claim `ver`) và thu hồi hoàn toàn phiên SSE cũ (`TASK007-O1`). *(OTP bảo mật tài khoản độc lập hoàn toàn với OTP giao nhận đã bị loại bỏ ở `V8`.)*
- **Tiêu chí nghiệm thu:**
  - Người dùng yêu cầu OTP → xác thực OTP (giới hạn 5 lần sai, lưu DB bền vững) → nhận reset token ngắn hạn (chỉ trong RAM, tự xóa khi rời luồng) → đặt mật khẩu mới bằng BCrypt, vô hiệu hóa OTP/reset token, toàn bộ JWT cũ và kết nối SSE cũ, không tự động đăng nhập.
  - Chống account enumeration kể cả khi SMTP lỗi/chậm/quá tải, chống brute force, replay attack, mass assignment, deadlock thứ tự khóa và race condition (login vs reset, double verify, double confirm).
  - Bắt buộc xác minh quyền sở hữu email (`email_verified_at != null`) trước khi dùng Quên mật khẩu; đăng ký mới yêu cầu xác minh email OTP trước khi đăng nhập lần đầu; tài khoản legacy vẫn đăng nhập bình thường và xác minh qua Hồ sơ.
  - Không lưu OTP/resetToken trong localStorage/sessionStorage/`location.state`/URL/log.
- **Test Evidence:** BE **112/112 tests pass** (`JwtServiceAndFilterTest` 7/7, `PasswordResetFlowIntegrationTest` 9/9 qua `springSecurityFilterChain`, `UserControllerSecurityTest` 7/7, `CooperativeApprovalTests` 5/5, `CooperativeRegistrationTests` 4/4, toàn bộ 19 suites regression 112/112 pass); FE `npm run typecheck` (0 lỗi), `npm run lint` (0 lỗi, 0 warning mới), `npm run build` (`✓ built in 25.94s`). **Runtime trình duyệt + PostgreSQL test (`V12`/`V13`) + SMTP thật:** `Not Verified`.
- **Handoff Notes:** Đã hoàn tất sửa toàn bộ phát hiện vòng 1 (`TASK007-H1`, `H2`, `M1`..`M4`, `L1`, `L2`, `O1`), giữ nguyên `V11`/`V12` và tạo `V13__email_verification_and_security_hardening.sql`. Đã ghi nhận `TASK007-O2` vào backlog `TASK-009`/`TASK-010`. Chi tiết đối chiếu từng finding xem tại [TASK-007-DEV.md](./handoffs/TASK-007-DEV.md).

---

<a id="task-008"></a>
### TASK-008 — Chốt phạm vi và xử lý Quản lý Vai trò & Nhóm quyền (RBAC động)
- **Ưu tiên:** `Low` | **Trạng thái:** `Blocked`
- **Assigned Agent:** `AI Tech Lead` *(chưa gán phiên cụ thể)* | **Reviewer:** `Project Owner`
- **Git Branch / Worktree:** `feat/task-008-rbac-decision`
- **Locked Scope (Quyền chỉnh sửa):** Chỉ `docs/TASKS.md` / `docs/ARCHITECTURE.md` ở bước chốt phạm vi; chỉ mở khóa `HTX-FE/src/features/roles/**`, `HTX-FE/src/features/permission-groups/**`, `HTX-FE/src/layouts/AdminLayout.tsx` *(hoặc module BE mới)* sau khi Project Owner chọn phương án A hay B.
- **Started At:** `Chưa bắt đầu` | **Last Updated:** `2026-12-14`
- **Phụ thuộc:** `TASK-001` + Quyết định của Project Owner | **Liên quan lỗi:** [BUG-008](./BUGS.md#bug-008)
- **Blocked Reason:** Chờ Project Owner chọn phương án (A) Triển khai RBAC động đầy đủ trong DB hoặc (B) Ẩn/loại bỏ 2 mục menu này khỏi `AdminLayout` nếu hệ thống chỉ cần 3 vai trò cố định (`ADMIN`, `HTX`, `COSTUMER`).
- **Mô tả:** Xử lý dứt điểm 2 màn hình đang là `PlaceholderPage` (`/admin/roles`, `/admin/permission-groups`).
- **Tiêu chí nghiệm thu:** Không còn `PlaceholderPage` trên giao diện quản trị Admin.
- **Test Evidence:** `Chưa thực hiện`
- **Handoff Notes:** Không tự ý dựng bảng RBAC mới trước khi có xác nhận từ Project Owner (tuân thủ YAGNI).

---

<a id="task-010"></a>
### TASK-010 — Dọn dẹp mã nguồn tồn dư & rà soát quy tắc email `@gmail.com`
- **Ưu tiên:** `Low` | **Trạng thái:** `Todo`
- **Assigned Agent:** `AI Frontend Developer` *(FE dead code)* / `AI Backend Developer` *(BE dead code — tách phạm vi không chồng lấn)* | **Reviewer:** `AI Tech Lead`
- **Git Branch / Worktree:** `chore/task-010-cleanup-dead-code`
- **Locked Scope (Quyền chỉnh sửa):**
  - Nhánh FE: `HTX-FE/src/mocks/**`, `HTX-FE/src/features/contact/pages/ContactPage.tsx`.
  - Nhánh BE: `task/src/main/java/com/example/task/products/service/ProductService.java` *(chỉ `updateProductForExcel`)*, `task/src/main/java/com/example/task/order/validator/OrderStatusValidator.java` *(chỉ comment cũ)*; chỉ sửa `UserService.java` (`GMAIL_PATTERN`) khi có phê duyệt của Project Owner.
- **Started At:** `Chưa bắt đầu` | **Last Updated:** `2026-12-14`
- **Phụ thuộc:** `TASK-009` (sau khi có full regression test) | **Liên quan lỗi:** [BUG-009](./BUGS.md#bug-009), [BUG-010](./BUGS.md#bug-010)
- **Blocked Reason:** Phần nới lỏng `GMAIL_PATTERN` (`BUG-010`) cần xác nhận nghiệp vụ của Project Owner.
- **Mô tả:** Xóa `HTX-FE/src/mocks/**`, `ContactPage.tsx` (không còn được import), xóa method `ProductService.updateProductForExcel` không còn caller, cập nhật comment cũ nhắc OTP trong `OrderStatusValidator.java`, và điều chỉnh regex email nếu Project Owner đồng ý cho phép email tên miền HTX/tổ chức.
- **Tiêu chí nghiệm thu:** Toàn bộ build và test BE/FE xanh sau khi xóa dead code.
- **Test Evidence:** `Chưa thực hiện`
- **Handoff Notes:** Kiểm tra lại toàn bộ reference bằng search trước khi xóa bất kỳ file/method nào. Đồng thời theo dõi backlog `TASK007-O2` (chuẩn hóa ràng buộc email duy nhất không phân biệt hoa/thường khi rà soát `GMAIL_PATTERN`).

---

## 4. Danh sách nhiệm vụ đã hoàn thành (Kèm bằng chứng thực tế)

| Mã | Tên nhiệm vụ | Vai trò | Trạng thái | Bằng chứng kiểm thử / xác minh thực tế (`Test Evidence`) |
|---|---|---|---|---|
| **TASK-101** | Đăng ký HTX, phân quyền danh mục kinh doanh & đề xuất danh mục mới | BE + FE | `Done` *(cần chạy lại Integration tại `TASK-011`)* | Code đầy đủ ở BE/FE + 3 file integration test tồn tại (`CooperativeRegistrationTests`, `CooperativeApprovalTests`, `CategoryProposalAndSearchTests`) đã biên dịch thành công; cần xác minh runtime lại ở `TASK-011`. |
| **TASK-102** | Kiểm duyệt sản phẩm, thư viện nhiều ảnh & Rich Text an toàn XSS | BE + FE | `Done` *(cần chạy lại Integration tại `TASK-011`)* | Migration `V2`, `V5` + `ProductModerationServiceTest`, `ProductContentChangeDetectorTest`, `ProductVisibilityPolicyTest`, `ProductMediaAndRichTextTests`, `ProductModerationIntegrationTests` đã biên dịch sạch. |
| **TASK-103** | Thông báo Realtime qua SSE sau khi commit transaction | BE + FE | `Done` *(cần chạy lại Integration tại `TASK-011`)* | `RealtimeNotificationPublisher`, `RealtimeTokenService`, `NotificationProvider`, `NotificationServiceTest`, `CooperativeListAndRealtimeNotificationTests` đã biên dịch sạch. |
| **TASK-104** | Giỏ hàng, sổ địa chỉ, đặt đơn COD, chat 1-1 & tranh chấp đơn hàng | BE + FE | `Done` *(chưa có full E2E)* | Các Controller/Service/Entity & trang FE đã triển khai đủ; chưa có bộ test tích hợp riêng cho Cart/Chat/Dispute. |
| **TASK-105** | Bỏ phí vận chuyển khỏi đơn hàng (`V6`) & sửa lỗi HTTP 500 (`V7`) | BE | `Done` | `V6`, `V7` đã tạo; `V7` đã áp dụng trên DB local. |
| **TASK-106** | Loại bỏ hoàn toàn OTP giao nhận, gộp xác nhận giao hàng & thu COD hai phía + sửa lỗi `NotificationProvider` | BE + FE | `Done` | Đã xóa 10 file OTP BE & `useOtpCountdown.ts`; thêm `V8`; `OrderReconciliationServiceTest`: **5/5 pass**; FE typecheck & lint pass. |
| **TASK-107** | Nâng cấp Dashboard Thống kê kinh doanh HTX & tái sử dụng cho Admin kèm Top 10 HTX + Excel 6 sheet | BE + FE | `Done` | `V9` đã áp dụng DB local; `HtxAnalyticsServiceTest`: **8/8 pass**; đã sửa lỗi sắp xếp Top doanh thu; FE typecheck & lint pass. |
| **TASK-108** | Tự động sinh mã sản phẩm `{HTX}-{CAT}-{6DIGITS}`, bất biến & tìm kiếm theo mã (BE + FE) | BE + FE | `Done` | `V10` đã áp dụng DB local; `ProductCodeGeneratorServiceTest`: **7/7 pass**; FE typecheck & lint pass. |
| **TASK-109** | Bắt buộc kiểm tra danh mục HTX đã đăng ký khi Admin tạo/sửa sản phẩm hộ HTX | BE + FE | `Done` | BE `mvnw test-compile` **BUILD SUCCESS**; FE `npm run typecheck` & `eslint` pass. |
| **TASK-110** | Bỏ cột mã sản phẩm trong nhập/xuất Excel & dùng chung luồng tự sinh mã khi nhập Excel | BE + FE | `Done` | `ProductExcelServiceTest`: **3/3 pass**; `ProductCodeGeneratorServiceTest`: **7/7 pass**; `ProductModerationIntegrationTests` cập nhật & biên dịch sạch; FE `npm run typecheck` & `eslint` pass. |
| **TASK-111** | Tạo 7 file tài liệu quản lý dự án đầu tiên trong `docs/` | `AI Documentation` / `AI Tech Lead` | `Done` | Đã tạo 7 file chuẩn trong `docs/` không chỉnh sửa source code nghiệp vụ. |
| **TASK-112** | Chuẩn hóa quy tắc tiếp nhận đa AI (`AGENTS.md`, `.clinerules/`, `FRONTEND_GUIDELINES.md`, đồng bộ `HTX-FE` docs, nâng cấp `TASKS`/`PROGRESS`/`AI_ROLES`/`BUGS`) | `AI Documentation` / `AI Tech Lead` | `Done` | Đã tạo/đồng bộ toàn bộ tài liệu, rà soát sạch thông tin nhạy cảm & kiểm tra nhất quán liên kết, mã `TASK`/`BUG`. |
| **TASK-012** | Chuẩn hóa cấu trúc package DTO Backend theo `docs/cẩm nang code BE.md` (mẫu `categories`: `dto/request/` & `dto/response/`, bỏ file `*Dtos.java` và file đặt thẳng trong `dto/`) — nhánh `refactor/backend-dto-structure` | `Antigravity` (`SINGLE_AGENT`) | `Review` | `mvnw clean compile` (279 files) & `mvnw test` (**118/118 pass**, 20 suites); giữ nguyên 100% API contract, JSON fields, validation, DB schema. Chờ PO nghiệm thu/merge. |
| **TASK-013** | Sản phẩm được yêu thích (`GET /api/products/top-rated`, `sortBy=rating`) & hiển thị đánh giá sao thực tế trên `ProductCard` toàn hệ thống — nhánh `feat/task-013-top-rated-products-and-card-rating` *(DEV_REVIEW 2/2 vòng FAIL; đã hoàn tất Final Post-review Remediation & Final Acceptance theo điều kiện Project Owner — đây là Developer self-verification, không phải independent review PASS)* | `Antigravity` (`SINGLE_AGENT` Remediation & Acceptance; trước đó `DEV_REVIEW` với `Codex`) | `Done` | **Final Acceptance (`e7828f1`):** BE H2 **133/133 pass**; PostgreSQL 18.3 cô lập bằng tài khoản không phải superuser (`htx_test_runner`/`htx_mod_runner`, `permission denied` trên DB `HTX` thật) **39/39 pass** (`32/32` trên schema clone `HTX` `ddl-auto=validate` + `ProductModerationIntegrationTests` `7/7` trên DB cô lập); `<= 3 SELECT` (size 8/20/50/100), `EXPLAIN` **1.425 ms** (`HashAggregate loops=1`), HTTP benchmark 0 lỗi (`176.9 / 242.7 / 225.9 / 271.0 RPS`); FE `typecheck`/`lint`(4 warning cũ, 0 lỗi)/`build` pass; **Chrome Headless CDP E2E thật 35/35 pass** (Loading Skeleton `.animate-pulse`, Top-Rated 8 card + Xem tất cả, card chưa đánh giá `(0)`, `R2-03` tìm kiếm từ trang 2 giữ `sort=rating_desc` + reset page + network `sortBy=rating&sortDir=desc` + F5 + Back/Forward, `R2-04` responsive 320/375/768/1280px `scrollWidth === clientWidth` với `overflowX=visible`, Admin xóa sản phẩm fixture qua UI). Màn Admin review chưa có nút UI Ẩn/Hiện (ngoài phạm vi, tách backlog riêng). Chi tiết: [TASK-013-REMEDIATION.md](./handoffs/TASK-013-REMEDIATION.md). |
