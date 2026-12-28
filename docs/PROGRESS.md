# THEO DÕI TIẾN ĐỘ DỰ ÁN (PROGRESS)

> **Thời gian cập nhật gần nhất:** 2026-12-16 (UTC+7)  
> **Nguyên tắc ghi nhận:** Không sử dụng con số phần trăm hoàn thành ước lượng thiếu căn cứ. Mọi trạng thái dưới đây chỉ được đánh dấu `Đạt` khi có **bằng chứng thực tế** (source code đã kiểm tra hoặc kết quả chạy test/review cụ thể); trường hợp chưa kiểm chứng được ghi rõ `Chưa` hoặc `Chưa xác minh`.  
> **Tài liệu liên quan:** [../AGENTS.md](../AGENTS.md) | [PROJECT.md](./PROJECT.md) | [ARCHITECTURE.md](./ARCHITECTURE.md) | [TASKS.md](./TASKS.md) | [BUGS.md](./BUGS.md) | [CHANGELOG.md](./CHANGELOG.md)

---

## 1. Giải thích 6 mức độ xác minh trạng thái

| Cột trạng thái | Ý nghĩa | Điều kiện để đánh dấu `Đạt` |
|---|---|---|
| **Implemented** | Mã nguồn BE & FE đã triển khai đầy đủ theo yêu cầu nghiệp vụ hiện hành | Đã đối chiếu trực tiếp source code, không còn `PlaceholderPage` ở luồng chính |
| **Unit Tested** | Đã chạy kiểm thử đơn vị (JUnit/Mockito ở BE; Vitest ở FE khi có) | Có lệnh chạy & số lượng test pass cụ thể |
| **Integration Tested** | Đã chạy kiểm thử tích hợp (`@SpringBootTest` / MockMvc / DB) thành công sau thay đổi gần nhất | Đã chạy thực tế và pass 100% ở trạng thái code hiện tại |
| **E2E Tested** | Đã kiểm thử luồng người dùng cuối (trình duyệt thật / Playwright / E2E script) | Có biên bản/kịch bản E2E pass trên FE + BE + PostgreSQL |
| **Reviewed** | Đã qua bước review code chéo theo quy trình `AI_ROLES.md` | Có kết quả review độc lập và không còn lỗi Blocker/Critical mở |
| **Production Ready** | Sẵn sàng triển khai môi trường thật | Đạt tất cả mức trên + đã khắc phục lỗi bảo mật `Critical` (`BUG-001`..`BUG-003`) & `High` (`BUG-004`) + có Flyway & Git |

---

## 2. Ma trận trạng thái theo từng Module (Có bằng chứng thực tế)

| Module | Implemented | Unit Tested | Integration Tested | E2E Tested | Reviewed | Production Ready | Bằng chứng & Ghi chú thực tế |
|---|---|---|---|---|---|---|---|
| **Auth & User Management** | Một phần | **Đạt (BE)** | **Đạt (BE)** | Một phần | PO đã chấp thuận mã nguồn và bảo mật vòng 2 (`TASK-001`); `TASK-007` chờ Codex review vòng 2/2 | **Chưa** | `TASK-001`/`TASK-002` giữ `Review` (`BUG-R14`). `TASK-007` (Quên & Đặt lại mật khẩu OTP + Xác minh email `V13` + `token_version` + thu hồi SSE `TASK007-O1`) đã hoàn tất sửa phát hiện vòng 1 trên `feat/task-007-password-reset` (BE **112/112 pass**, gồm `PasswordResetFlowIntegrationTest` 9/9, `JwtServiceAndFilterTest` 7/7, `UserControllerSecurityTest` 7/7; FE typecheck/lint/build pass; runtime PostgreSQL/SMTP/trình duyệt `Not Verified`). [Bảng nghiệm thu runtime](#task-001-runtime-qa). |
| **HTX Registration & Category Permissions** | Đạt | **Đạt (BE)** | **Đạt (BE)** | Chưa | Chưa | **Chưa** | `CooperativeRegistrationTests`, `CooperativeApprovalTests`, `CategoryProposalAndSearchTests` đều pass trên H2 (tổng 31/31 Integration Tests pass). |
| **Categories (Cây danh mục)** | Đạt | Chưa | **Đạt (BE)** | Chưa | Chưa | **Chưa** | CRUD Admin có `ActorAccessValidator` + `CategoryProposalAndSearchTests` pass trên H2. |
| **Products, Moderation, Media & Rich Text** | Đạt | **Đạt (BE)** | **Đạt (BE)** | Chưa | Chưa | **Chưa** | `ProductModerationServiceTest` (6/6), `ProductContentChangeDetectorTest` (3/3), `ProductVisibilityPolicyTest` (5/5), `ProductMediaAndRichTextTests` (10/10), `ProductModerationIntegrationTests` (3/3) đều pass 100%. |
| **Auto Product Code & Excel Import/Export** | Đạt | **Đạt (BE)** | **Đạt (BE)** | Chưa | Chưa | **Chưa** | `ProductCodeGeneratorServiceTest` (**7/7 pass**), `ProductExcelServiceTest` (**3/3 pass**), `ProductModerationIntegrationTests` (Excel no-SKU pass), FE `typecheck`/`lint`/`build` pass; đã gắn Bearer header khi xuất/tải mẫu Excel. |
| **Cart, Address & COD Checkout** | Đạt | Chưa | Chưa | Chưa | Chưa | **Chưa** | Đã triển khai đủ Controller/Service/UI (`V6`), cần nghiệm thu E2E sau tích hợp JWT (`TASK-009`). |
| **Order Lifecycle & Dual COD Reconciliation** | Đạt | **Đạt (BE)** | Chưa | Chưa | Chưa | **Chưa** | `OrderReconciliationServiceTest` (**5/5 pass**), `OrderStatusValidatorTest` (**3/3 pass**); FE `typecheck`/`lint`/`build` pass. Cần xác minh `V8` trên DB local (`BUG-S02`). |
| **Order Disputes (Tranh chấp)** | Đạt | Chưa | Chưa | Chưa | Chưa | **Chưa** | Có đủ API & UI mở tranh chấp, tải bằng chứng, Admin xử lý; cần test E2E. |
| **Chat 1-1 & Contact Requests** | Đạt | Chưa | Chưa | Chưa | Chưa | **Chưa** | Có đủ API & UI, `ChatRateLimiter`, tải đính kèm dùng Bearer header, `ContactRequestPage` đã chuyển sang `/api/users/public-stores`. |
| **Notifications & SSE Realtime** | Đạt | **Đạt (BE)** | **Đạt (BE)** | Chưa | Chưa | **Chưa** | `NotificationServiceTest` (**9/9 pass**) & `CooperativeListAndRealtimeNotificationTests` (4/4 pass) & `PasswordResetFlowIntegrationTest` SSE revocation pass trên H2; SSE dùng stream token 4 phần gắn `tokenVersion` (`1800s` TTL) và tự đóng kết nối cũ khi đổi/đặt lại mật khẩu (`TASK007-O1`). |
| **Reviews & Ratings** | Đạt | Chưa | Chưa | Chưa | Chưa | **Chưa** | Có API & UI đánh giá cha/con, tổng hợp sao, kiểm duyệt Admin; đã gắn Bearer header cho `deleteReview`. |
| **Business Analytics (HTX & Admin)** | Đạt | **Đạt (BE)** | Chưa | Chưa | Chưa | **Chưa** | `HtxAnalyticsServiceTest` (**8/8 pass**); đã gắn Bearer header cho xuất Excel 6 sheet; FE `typecheck`/`lint`/`build` pass. |
| **Legacy Product/Store Statistics (Admin)** | Một phần | Chưa | Chưa | Chưa | Chưa | **Chưa** | Mở `BUG-007`: tải danh sách bị cắt ở 100 bản ghi & N+1 HTTP calls (`useProductStatistics`). Chờ `TASK-006`. |
| **Roles & Permission Groups (RBAC động)** | **Chưa** | Chưa | Chưa | Chưa | Chưa | **Chưa** | Chỉ có `PlaceholderPage` ở FE, chưa có bảng/API BE (`TASK-008`, chờ quyết định PO). |
| **DevOps, Git, Flyway & Automated QA** | Một phần | N/A | N/A | Chưa | Chưa | **Chưa** | Đã xong `TASK-003` (tách env + `.env.example` + `.env` import) và `TASK-004` (Monorepo Git baseline `350259e`). Còn mở `BUG-006` (Flyway — `TASK-005`) và test tự động FE (`TASK-009`). |
| **Documentation & AI Governance (`docs/`, `AGENTS.md`, `.clinerules/`)** | **Đạt** | N/A | N/A | N/A | **Đạt** | N/A | Hoàn tất 7 tài liệu chuẩn `docs/`, `FRONTEND_GUIDELINES.md`, `AGENTS.md` gốc, `.clinerules/`, đồng bộ `HTX-FE/AGENTS.md` & `README.md`, đã kiểm tra chéo link, ID và không có thông tin nhạy cảm. |

---

<a id="task-001-runtime-qa"></a>
## Nghiệm thu runtime TASK-001 và TASK-002

**16/12/2026 · SINGLE_AGENT · QA Tester · `0d886b34defa02bbe580a6ff7158399c9afa420a`.** Antigravity đã kết thúc vòng 2/2 với kết quả `BLOCKED` do thiếu runtime tại thời điểm review. Project Owner chấp thuận mã nguồn và bảo mật trong phạm vi. Hồ sơ QA này bổ sung kết quả runtime, với bộ tự động BE 100/100 và FE typecheck/lint/build dùng lại từ bản bàn giao. [DEV](./handoffs/TASK-001-DEV.md) · [Reviewer](./handoffs/TASK-001-REVIEW.md)

Spring Boot chạy từ JAR đã đóng gói trên revision bàn giao, frontend chạy Vite từ working tree sạch mã nguồn. Trình duyệt và API sử dụng PostgreSQL 18.3 cô lập cùng dữ liệu tổng hợp. PostgreSQL dev tại `localhost:5432/HTX` chỉ được đọc metadata và xuất bằng `pg_dump --schema-only` trong phiên chỉ đọc. Bản sao schema không chứa bản ghi dev. Cả hai tiến trình Spring Boot chạy với Hibernate `ddl-auto=validate` bằng tham số phiên chạy.

| Hạng mục | Kết quả | Bằng chứng thực tế |
|---|---|---|
| A. Admin đăng nhập và tải lại | PASS | Dashboard Quản trị và menu quản trị vẫn truy cập được sau F5. |
| A. Quản lý người dùng và giới hạn hồ sơ | PASS | Sửa tên Customer từ UI, xác nhận thay đổi bằng GET hồ sơ. Khóa rồi mở khóa một tài khoản QA. GET danh sách bằng Admin trả 200 và JSON không có trường `password`. Customer đọc danh sách và hồ sơ Admin trả 403, khách chưa đăng nhập trả 401. |
| A. Xóa tài khoản và xử lý hồ sơ vắng mặt | FAIL | Customer xóa tài khoản QA khác trả 403. Admin xóa trả 204; bản ghi biến mất khỏi danh sách và đăng nhập bằng tài khoản đã xóa không cấp token. GET chi tiết sau xóa hoặc với ID không tồn tại trả 500 thay vì phản hồi không tìm thấy. `BUG-R14`. |
| A. Duyệt và từ chối HTX | PASS | Hai hồ sơ QA từ biểu mẫu chính thức. Admin duyệt hồ sơ thứ nhất cùng danh mục; UI báo thành công. Từ chối hồ sơ thứ hai với lý do QA; UI hiển thị lý do và thông báo tài khoản giữ quyền Customer. |
| A. Duyệt sản phẩm | PASS | Admin duyệt sản phẩm QA đang chờ; UI xác nhận và hiển thị trạng thái Đã phê duyệt. |
| A. Thống kê và phản hồi Excel | PASS | UI hiển thị thống kê toàn sàn. API xuất thống kê trả 200 và workbook đọc được với đúng 6 sheet. |
| A/B/D. File tải về từ trình duyệt | NOT VERIFIED | UI phát lệnh tải báo cáo Admin, tải mẫu HTX, xuất Excel HTX và tải tệp chat. UI HTX báo xuất thành công. Trình duyệt kiểm thử hủy lượt tải khi kiểm tra file Excel. Byte và nội dung tải qua API đã xác minh riêng. |
| B. Đăng ký HTX chính thức, PENDING và route | PASS | Gửi biểu mẫu có URL hồ sơ giả lập và danh mục có sẵn. Màn hình báo thành công. Tài khoản PENDING đăng nhập thấy đang xét duyệt, vào `/htx/products` bị chuyển sang `/403`. Cùng tài khoản mở được route quản lý sản phẩm sau khi Admin duyệt. |
| B. HTX đăng và sửa sản phẩm | PASS | Tạo sản phẩm từ UI và nhận trạng thái Chờ phê duyệt. Sửa giá từ 15.000 ₫ lên 16.000 ₫, lưu thành công và thấy giá mới trong bảng. |
| B. Tải mẫu, workbook đúng phạm vi gian hàng | PASS | API trả 200 và workbook mẫu đọc được. Workbook xuất từ HTX chỉ có sản phẩm của gian hàng QA, không chứa sản phẩm fixture của HTX khác. Đổi tham số sang gian hàng khác nhận 403. |
| C. Đăng nhập, đăng ký và giữ phiên | PASS | Form đăng ký Customer báo thành công, trang công khai hiển thị tài khoản mới và vẫn giữ phiên sau F5. Tài khoản fixture đăng nhập riêng thành công để kiểm thử chat. |
| C. Giỏ hàng và đặt hàng COD | PASS | UI thêm sản phẩm, hiển thị giỏ, lưu địa chỉ giả lập và đặt đơn COD thành công. GET đơn của Customer trả đơn QA có trạng thái `PENDING`, phương thức `COD`. |
| C. Đánh giá | PASS | Dùng lại bằng chứng cùng revision về API tạo và UI sửa đánh giá chính chủ, giữ nội dung sau F5. Phiên QA này đã xóa đánh giá thử và thấy trang trở về trạng thái chưa có đánh giá. |
| C. Đăng xuất và trang công khai | PASS | Sau đăng xuất, trang chủ, danh sách và chi tiết sản phẩm, danh sách và chi tiết gian hàng, trang liên hệ đều hiển thị. Mở hồ sơ riêng sau đăng xuất chuyển về đăng nhập. |
| D. SSE realtime trên trình duyệt | PASS | Giữ nguyên tab Admin trong khi gửi hồ sơ HTX ở tab khác. Bộ đếm tăng từ 1 lên 2 và menu hiển thị tên hồ sơ vừa gửi mà không F5. |
| D. Gửi, tải qua API và gỡ tệp chat bản nháp | PASS | Gửi tệp tổng hợp trả 201, tải lại trả 200 và byte trùng với bản gốc. UI hiển thị tệp đã gửi. Chọn tệp mới và bấm Bỏ tệp làm tệp bản nháp biến mất, nút Gửi bị vô hiệu hóa. |
| D. Xóa tệp chat đã gửi | FAIL | UI hội thoại chỉ có nút tải trên tệp đã gửi. Thử DELETE tại đường dẫn tài nguyên đính kèm trả 404 và GET download ngay sau đó vẫn trả 200. Cần PO xác nhận yêu cầu xóa tệp đã gửi. `BUG-R15`. |
| D. Xóa liên module | PASS | Qua UI, chủ HTX xóa sản phẩm thử, Admin xóa danh mục thử và Customer xóa đánh giá chính chủ. Cả ba bản ghi biến mất khỏi giao diện tương ứng. |
| D. Tương thích schema PostgreSQL dev hiện tại | PASS | Bản sao chỉ gồm schema hiện tại khởi động với `ddl-auto=validate`. Dữ liệu QA tạo sau khi khởi động. Đã chạy đăng nhập, đăng ký HTX, ghi thời điểm yêu cầu danh mục và đọc thông báo `HTX_REGISTRATION_REQUESTED`. Metadata dev có bảng lịch sử OTP cũ và sáu cột thời gian dùng `timestamptz` so với `timestamp` trên schema cô lập ban đầu. |

**TASK-001** giữ `Review`. Còn xác nhận file lưu được trên trình duyệt phát triển và quyết định của PO về xóa tệp đã gửi. **TASK-002** giữ `Review` riêng. DTO, phân quyền, cập nhật, khóa/mở khóa và việc ngăn sử dụng tài khoản đã xóa đạt trong các ca đã chạy. `BUG-R14` chặn nghiệm thu hành vi truy xuất hồ sơ vắng mặt.

Để xác nhận file trên trình duyệt phát triển, dùng môi trường thử có dữ liệu tổng hợp và quyền tương ứng. Admin mở **Thống kê bán hàng → Xuất báo cáo → Báo cáo tổng hợp**, lưu và mở workbook 6 sheet. HTX mở **Quản lý sản phẩm → Nhập Excel → Tải file mẫu**, rồi **Xuất Excel**, mở hai file và kiểm tra workbook xuất chỉ có sản phẩm của gian hàng đó. Customer mở tệp đã gửi trong hội thoại QA, lưu file và kiểm tra mở được ảnh. Ghi lại tên file, số sheet và kết quả mở.

---

## 3. Công việc đã hoàn thành gần đây

- **Chuẩn hóa tài liệu & quy tắc đa AI (`TASK-111`, `TASK-112`):** Tạo `AGENTS.md` gốc, `.clinerules/`, `docs/FRONTEND_GUIDELINES.md`, 7 tài liệu chuẩn trong `docs/`, đồng bộ `HTX-FE/AGENTS.md` & `HTX-FE/README.md`, gỡ bỏ thông tin nhạy cảm khỏi tài liệu.
- **Nhập/xuất Excel sản phẩm không cần cột mã (`TASK-110`):** Gỡ cột `Mã SKU` trong `ProductExcelService`, nhập Excel dùng chung luồng tự sinh mã và kiểm tra danh mục HTX; bổ sung `ProductExcelServiceTest` (3/3 pass).
- **Ràng buộc danh mục HTX khi Admin tạo/sửa sản phẩm (`TASK-109`):** Áp dụng kiểm tra bắt buộc ở cả BE và FE.
- **Tự động sinh mã sản phẩm (`TASK-108`):** Triển khai `ProductCodeGeneratorService`, `IssuedProductCode`, `V10`, UI `ProductCodeBadge` & tìm kiếm theo mã (`ProductCodeGeneratorServiceTest`: 7/7 pass).
- **Dashboard Thống kê kinh doanh HTX & Admin (`TASK-107`):** Triển khai 6 KPI, biểu đồ, Top 10 HTX bán chạy, xuất Excel 6 sheet, `V9`, sửa lỗi sắp xếp Top doanh thu (`HtxAnalyticsServiceTest`: 8/8 pass).
- **Loại bỏ OTP giao nhận (`TASK-106`):** Gộp xác nhận giao hàng & thu COD hai phía, xóa toàn bộ thành phần OTP giao nhận, sửa lỗi `NotificationProvider` (`OrderReconciliationServiceTest`: 5/5 pass).

---

## 4. Công việc đang thực hiện & Kế hoạch tiếp theo

- **Đang thực hiện:** Không có nhánh code nghiệp vụ dở dang.
- **Chuỗi ưu tiên tiếp theo (theo đúng thứ tự tại [TASKS.md](./TASKS.md)):**
  1. **`TASK-003`** — Bảo vệ thông tin nhạy cảm: tách cấu hình DB/secret ra biến môi trường & tắt `show-sql` ở prod.
  2. **`TASK-004`** — Khởi tạo Git baseline sau khi được Project Owner phê duyệt mô hình repo.
  3. **`TASK-011`** — Kiểm thử baseline trọn bộ 16 file test Backend + FE build/lint/typecheck + xác minh `V8` trên DB local.
  4. **`TASK-002`** → **`TASK-001`** *(tuần tự, không song song)* — Vá rò rỉ `User.password` & phân quyền `/api/users/**`, sau đó chuyển xác thực sang Spring Security + JWT.
  5. **`TASK-005`** — Chuẩn hóa Flyway Migration kèm Backup, Audit Schema, thử trên DB clone và phương án Rollback.
  6. **`TASK-009`** — Kiểm thử hồi quy toàn hệ thống + thiết lập bộ kiểm thử tự động Frontend.
  7. **`TASK-006`, `TASK-007`, `TASK-008`, `TASK-010`** — Tối ưu thống kê sản phẩm/gian hàng Admin, hoàn thiện Quên mật khẩu, chốt RBAC và dọn dead code.

---

## 5. Những vấn đề đang cản trở tiến độ / Rủi ro hiện hữu

1. **Rủi ro bảo mật chưa đóng (`BUG-001`..`BUG-003` mức `Critical`; `BUG-004` mức `High`):** Chặn trạng thái `Production Ready` của toàn bộ hệ thống cho đến khi hoàn tất `TASK-003` → `TASK-002` → `TASK-001`.
2. **Chưa có Git baseline (`BUG-005`):** Cần phê duyệt của Project Owner tại `TASK-004` sau khi tách bí mật ở `TASK-003`.
3. **Chưa chạy trọn bộ Integration Tests (`BUG-S01`):** Cần thực thi `TASK-011` để có số liệu kiểm chứng baseline đáng tin cậy trước khi refactor `UserController` & JWT.
4. **Cảnh báo môi trường test JDK 25:** Trên Windows, chạy `.\mvnw.cmd test` mặc định có thể bị treo khi Mockito self-attach nếu không truyền `-DargLine=-javaagent:<path-to-byte-buddy-agent-1.17.8.jar>`.

---

## 6. Nhật ký làm việc của AI

| Ngày | Vai trò / Phiên | Tóm tắt công việc | Bằng chứng kiểm chứng thực tế |
|---|---|---|---|
| 2026-12-10 → 2026-12-14 | AI BE + FE Session | Sửa lỗi 500 `completion_source` (`V7`), loại bỏ OTP giao nhận (`V8`), sửa `NotificationProvider`. | `OrderReconciliationServiceTest`: 5/5 pass; FE typecheck & eslint pass. |
| 2026-12-10 → 2026-12-14 | AI BE + FE Session | Nâng cấp Dashboard Thống kê HTX & Admin kèm Top 10 HTX + Excel 6 sheet (`V9`); sửa lỗi sort Top doanh thu. | `HtxAnalyticsServiceTest`: 8/8 pass; FE typecheck & eslint pass. |
| 2026-12-10 → 2026-12-14 | AI BE + FE Session | Tự sinh mã sản phẩm (`V10`), kiểm tra danh mục HTX khi Admin thêm/sửa sản phẩm, bỏ cột SKU trong nhập/xuất Excel. | `ProductCodeGeneratorServiceTest`: 7/7 pass; `ProductExcelServiceTest`: 3/3 pass; 16/16 test file biên dịch sạch; FE `npm run typecheck` & `eslint` pass. |
| 2026-12-14 | AI Architect / Tech Lead / PM | Xây dựng 7 file tài liệu chuẩn trong `docs/`. | Đối chiếu trực tiếp source code, không chỉnh sửa code nghiệp vụ. |
| 2026-12-14 | AI chính (Ổn định hóa sau Multi-Agent) | Sửa lỗi gốc `AuthProvider` Fast Refresh (`authContextStore.ts`), thêm `/api/users/public-stores` khôi phục toàn bộ trang công khai, cấp JWT khi đăng ký Customer, sửa thứ tự matcher `SecurityConfig`, thêm `spring.config.import` nạp `.env`, thêm 401 session handler & Bearer header cho Excel, sửa 1 integration test lỗi thời (`ProductMediaAndRichTextTests`). | BE **91/91 tests pass** (60/60 Unit + 31/31 Integration); FE `npm run typecheck` (0 lỗi), `npm run lint` (0 lỗi), `npm run build` (`✓ built in 33.32s`). |
| 2026-12-16 | Developer (`DEV_REVIEW` — `TASK-007` Vòng 2/2) | Sửa toàn bộ phát hiện review vòng 1 của Codex (`TASK007-H1`, `H2`, `M1`..`M4`, `L1`, `L2`, `O1`): tách gửi SMTP sang `AFTER_COMMIT` async + phản hồi `200` đồng nhất + thu hồi đúng `sessionId` lỗi; bổ sung xác minh email `V13` (`email_verified_at`, OTP đăng ký & Hồ sơ); chuẩn hóa thứ tự khóa `User → Session`; giới hạn bộ nhớ rate limiter (IP trước email); chặn mass assignment; dọn sạch RAM `resetToken` + `AbortController` ở FE; strict `ver` claim & scalar query `findActiveTokenVersionById`; thu hồi hoàn toàn SSE cũ (`tokenVersion` + TTL 1800s). | BE **112/112 tests pass** (19 suites, gồm `PasswordResetFlowIntegrationTest` 9/9, `JwtServiceAndFilterTest` 7/7, `UserControllerSecurityTest` 7/7); FE `npm run typecheck` (0 lỗi), `npm run lint` (0 lỗi, 0 warning mới), `npm run build` (`✓ built in 25.94s`). Runtime PostgreSQL/SMTP/trình duyệt: `Not Verified`. |
| 2026-12-16 | Developer (`SINGLE_AGENT` — `BUG-R18`) | Sửa lỗi HTTP 500 khi Admin xóa sản phẩm (`DELETE /api/products/{id}`): sửa `findByIdForUpdate` bỏ `LEFT JOIN FETCH` trên PostgreSQL, kết hợp Hard Delete / Soft Delete (`ProductStatus.DELETED`) theo `order_items`, dọn `cart_items`, khóa `Product` chống race xóa–checkout, map SQLSTATE `23503` → `409`, cập nhật hộp thoại & phân trang FE. | BE **118/118 tests pass** (H2) + `ProductDeleteIntegrationTest` **6/6 pass** trên PostgreSQL 18.3 cô lập (`ddl-auto=validate`); FE `typecheck`/`lint`/`build` pass. Trình duyệt trực tiếp: `Not Verified`. |
| 2026-12-17 | Developer (`SINGLE_AGENT` — `TASK-012`) | Chuẩn hóa cấu trúc DTO Backend theo `docs/cẩm nang code BE.md`: tách 10 file DTO sai cấu trúc trên 8 module (`address`, `cart`, `contact`, `media`, `order`/`dispute`, `reviews`, `statistics`, `users`) thành 20 Request DTO (`dto/request/`) và 41 Response DTO (`dto/response/`) độc lập; xóa toàn bộ file `*Dtos.java` và file đặt thẳng trong `dto/`. | `mvnw clean compile` (279 files) pass; `mvnw test` **118/118 tests pass** (20 suites); 0 thay đổi JSON contract/schema/FE. |
| 2026-12-17 | Developer (`DEV_REVIEW` — `TASK-013` Vòng 2/2) | Sửa toàn bộ phát hiện review vòng 1 của Codex (`TASK013-H1`, `M1`–`M5`, `L1`): loại bỏ N+1 bằng `PublicProductListingProjection` (`<= 3 SELECT` cố định cho mọi page size); thay correlated subquery lặp bằng CTE `review_agg` (`HashAggregate loops=1`); thay giới hạn 3 cấp cha bằng CTE đệ quy chống vòng lặp `cat_descendants` hỗ trợ cây danh mục sâu bất kỳ; làm mỏng `ProductController` & gom phân trang/sort về `ProductService`; siết `sortBy=rating` chỉ nhận `desc`/rỗng (trả `400` với `asc`/sai); sửa tràn sao `ProductRatingRow` ở 320px/375px; giới hạn `ProductSort` & ẩn rating chưa tin cậy ở màn quản lý HTX; cập nhật checklist phân tầng vào `docs/cẩm nang code BE.md`. | BE H2 **123/123 pass** (`TopRatedProductsAndRatingIntegrationTest` 5/5); PostgreSQL 18.3 cô lập (`ddl-auto=validate`) **16/16 pass**; `EXPLAIN` `HashAggregate loops=1` (5.37 ms / 6.27 ms); HTTP benchmark 0 lỗi (152.3 / 260.0 RPS); FE `typecheck`/`lint`/`build` pass. Codex vòng 2/2 kết luận **FAIL** (còn `R2-01`..`R2-04`). |
| 2026-12-17 | Developer (`SINGLE_AGENT` — `TASK-013` Final Post-review Remediation) | Xử lý dứt điểm 4 finding còn mở sau review vòng 2 (`R2-01`..`R2-04`) và warning Fast Refresh mới: tạo `IsolatedTestDatasourceGuard` (`ApplicationContextInitializer`) chạy trước khi tạo `DataSource`/Hibernate DDL + bỏ toàn bộ `deleteAll()` toàn bảng sang dọn theo fixture ID; gỡ giới hạn `cd.depth < 100` trong 6 CTE `cat_descendants` (duyệt sâu bất kỳ, chống chu trình bằng `path`); sửa `PublicHeader.tsx` giữ `sort`/bộ lọc và reset `page` khi tìm kiếm trên `/products`, đồng thời thu gọn kích thước nút header ở breakpoint `<640px` chống tràn ngang 320px (không dùng `overflow-x-hidden`); tách hằng số `ProductSort` sang `product-sort.constants.ts`. | BE H2 **133/133 pass** (`IsolatedTestDatasourceGuardTest` 7/7, `TopRatedProductsAndRatingIntegrationTest` 8/8 gồm độ sâu 100/101/103 + chu trình `A→B→C→A` + tie-break `createdAt`/`id` + `<= 3 SELECT`); PostgreSQL 18.3 cô lập (`ddl-auto=validate`) **32/32 pass**; `EXPLAIN` `1.425 ms` (`HashAggregate loops=1`); HTTP benchmark 0 lỗi (`176.9 / 242.7 / 225.9 / 271.0 RPS`); FE `typecheck`/`lint`(4 warning cũ, 0 lỗi)/`build` pass. |
| 2026-12-17 | Developer (`SINGLE_AGENT` — `TASK-013` Final Acceptance & Close) | Hoàn tất nghiệm thu cuối cùng theo điều kiện Project Owner (Developer self-verification, không phải independent review PASS; giữ nguyên lịch sử FAIL 2 vòng của Codex): xác minh cách ly DB bằng tài khoản PostgreSQL không phải superuser (`htx_test_runner`/`htx_mod_runner`/`htx_e2e_runner`, `ERROR: permission denied` trên `HTX`), chạy bổ sung `ProductModerationIntegrationTests` (7/7), và chạy trọn bộ **Chrome Headless CDP E2E thật** cho `R2-03`, `R2-04`, Loading Skeleton, Top-Rated và Admin xóa sản phẩm fixture qua UI. Đóng `TASK-013` → `Done`. | PostgreSQL 18.3 cô lập **39/39 pass** (`32/32` trên `task013_accept_pg` + `7/7` `ProductModerationIntegrationTests` trên `task013_mod_pg`); **Chrome CDP E2E 35/35 pass** (Loading Skeleton, Top-Rated 8 card, `(0)` unrated, `R2-03` search từ trang 2 giữ `sort=rating_desc` + network `sortBy=rating&sortDir=desc` + F5 + Back/Forward, `R2-04` 320/375/768/1280px `scrollWidth===clientWidth` & `overflowX=visible`, Admin xóa SP fixture qua UI). |

---

## 7. Thông tin bàn giao cho AI tiếp nhận công việc

1. **Bắt buộc đọc trước khi làm:** [../AGENTS.md](../AGENTS.md) và danh sách tài liệu tương ứng vai trò tại [AI_ROLES.md](./AI_ROLES.md) (BE đọc thêm [cẩm nang code BE.md](./cẩm%20nang%20code%20BE.md); FE đọc thêm [FRONTEND_GUIDELINES.md](./FRONTEND_GUIDELINES.md) & [../HTX-FE/AGENTS.md](../HTX-FE/AGENTS.md)).
2. **Backend server cục bộ:** Nếu Backend Spring Boot đang chạy bên ngoài từ phiên trước, cần khởi động lại để nạp các chỉnh sửa mới nhất ở `ProductExcelService` và `ProductService`.
3. **Database cục bộ:** PostgreSQL cục bộ đã áp dụng `V7`, `V9`, `V10`; cần xác minh trạng thái `V8` trong `TASK-011` (chỉ đọc, không chạy lệnh phá hủy).
4. **Lệnh test Backend an toàn trên Windows JDK 25:**
   ```powershell
   Set-Location "c:\Users\Admin\Documents\HTX\task"
   .\mvnw.cmd test "-DargLine=-javaagent:$env:USERPROFILE\.m2\repository\net\bytebuddy\byte-buddy-agent\1.17.8\byte-buddy-agent-1.17.8.jar"
   ```
5. **Điểm bắt đầu tiếp theo theo đúng lộ trình:** Thực hiện **`TASK-003`** (tách thông tin nhạy cảm ra biến môi trường), sau đó xin phê duyệt Project Owner cho **`TASK-004`** (Git baseline) và chạy **`TASK-011`** (kiểm thử baseline) trước khi xử lý **`TASK-002` → `TASK-001`**.
