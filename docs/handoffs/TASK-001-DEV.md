# Báo cáo Developer — TASK-001

## Vòng 2/2 — Chờ Reviewer

- **Chế độ** `DEV_REVIEW` · **Trạng thái** `Review` · **Ngày** 2026-12-16
- Báo cáo Antigravity vòng 1 trả `FAIL` trên nhánh `feat/task-001-spring-security-jwt`, baseline `350259e`, revision `e3bb1d70fd9ffba10db499a87a11315c4ede1d2f`. Nhánh và revision này khớp với bản DEV vòng 1 và HEAD lúc tiếp nhận. [Báo cáo Reviewer vòng 1](./TASK-001-REVIEW.md)
- **Revision vòng 2** là commit cục bộ `0d886b34defa02bbe580a6ff7158399c9afa420a` trên nhánh `feat/task-001-spring-security-jwt`. Diff cần kiểm tra: `git diff e3bb1d7..0d886b3`. Commit có 32 file, gồm các thay đổi working tree đã bàn giao trước đó và phần bổ sung được Project Owner phê duyệt.
- Locked Scope và kiểm tra chồng lấn được ghi tại [TASK-001 trong TASKS.md](../TASKS.md#task-001). Bản working tree chuẩn bị trước đó được thay bằng commit này trước khi Antigravity bắt đầu vòng 2. Developer đã dừng chỉnh sửa mã nguồn và chờ vòng cuối trên revision này.

### Đối chiếu phát hiện và file thay đổi

| Phát hiện | Xác minh và xử lý ở vòng 2 |
|---|---|
| Critical-1 | Đã sửa `BUG-R10` theo phạm vi mở rộng. `ProductController`, `ProductImageController`, `MediaController` và `ReviewController` lấy actor từ `@AuthenticationPrincipal`. `ProductRequest` bỏ qua `actingUserId` trong JSON, `ReviewRequest` bỏ qua `userId` cũ. Backend kiểm tra vai trò, chủ sản phẩm, chủ ảnh tạm, tác giả đánh giá và quyền danh mục. HTX chỉ ghi sản phẩm của mình. Admin có thể tạo sản phẩm cho HTX được phép. Tài khoản hợp lệ vẫn có thể tải ảnh kèm đánh giá. |
| Critical-2 | Xác nhận endpoint đọc tài khoản công khai trả dữ liệu ngoài đối tượng gian hàng. `SecurityConfig`, `UserController` và `UserService` tách hồ sơ riêng (chính chủ/Admin) khỏi chi tiết gian hàng công khai (HTX đang hoạt động, đã xác minh). `UserResponse` mô tả rõ DTO gian hàng. `store.service.ts` và lookup người bán trong `auth.service.ts` gọi endpoint công khai. Giữ thông tin liên hệ của HTX đã xác minh phục vụ gian hàng và trang Liên hệ. |
| High-1 | Xác nhận JWT bị từ chối ở filter nhưng endpoint hồ sơ trước đó vẫn trả bản công khai. `AuthContext.tsx` và `auth.service.ts` khôi phục phiên qua hồ sơ được bảo vệ. API từ chối JWT hết hạn và trình duyệt đưa phiên đã hết hạn về trang đăng nhập khi mở hồ sơ. |
| High-2 | Xác nhận hồi quy kiểm tra số điện thoại. `UserService` dùng chung kiểm tra 10 chữ số, kiểm tra trùng với tài khoản khác và chuẩn hóa chuỗi trắng cho hai đường cập nhật hồ sơ. |
| High-3 | Xác nhận thiếu kiểm tra trên ba endpoint. `UserController` kiểm tra chính chủ/Admin khi đọc hai endpoint quyền danh mục. `SecurityConfig` giới hạn xuất Excel cho Admin hoặc HTX đã xác minh với đúng mã gian hàng của mình. Luồng HTX hiện gửi mã này. Tải mẫu yêu cầu vai trò Admin/HTX. |
| Medium-1 | Bốn bài MockMvc trong `UserApiSecurityIntegrationTest` chạy qua chuỗi Spring Security và kiểm tra hồ sơ, danh mục, Excel, điện thoại, tài khoản khóa/xóa. `ProductModerationIntegrationTests` chạy qua chuỗi bảo mật thật và thêm bốn bài tương ứng với sản phẩm, ảnh sản phẩm, media, đánh giá. `JwtServiceAndFilterTest` kiểm tra JWT hết hạn đúng tại biên `exp` bằng đồng hồ cố định, đồng thời xác nhận filter không xác thực phiên hết hạn. |
| Medium-2 | `apiClient.ts`, `product.service.ts` và `review.service.ts` dùng chung xử lý 401 cho các yêu cầu trực tiếp trong phạm vi. Các yêu cầu trực tiếp của category, chat và HTX analytics còn mở tại `BUG-R13`. |
| Medium-3 | `JwtAuthenticationFilter` chuẩn hóa đọc tên header và giá trị số. `UserController` bỏ việc lấy danh tính Admin từ query. `application-prod.properties` đã yêu cầu biến khóa môi trường. Loại khóa mặc định cố định khỏi `JwtService` và cấu hình chung. Chế độ mặc định dùng khóa ngẫu nhiên mỗi lần khởi động nếu thiếu biến môi trường, cấu hình test có khóa riêng. |

### Bằng chứng kiểm thử

- **Backend** Maven 3.9.11 với cache cục bộ, JDK 25 và byte-buddy-agent 1.17.8. `test-compile package` thành công. **100/100 pass**, 0 failures, 0 errors, 0 skipped. `ProductModerationIntegrationTests` 7/7, `UserApiSecurityIntegrationTest` 4/4, `UserControllerSecurityTest` 7/7, `JwtServiceAndFilterTest` 5/5.
- **Frontend** `npm run typecheck` pass. `npm run lint` pass, 0 lỗi và 5 cảnh báo Fast Refresh sẵn có ở ba file ngoài phạm vi. `npm run build` pass, có cảnh báo kích thước bundle. Build dùng quyền chạy ngoài sandbox do lỗi truy cập khi Vite đọc cấu hình.
- **Runtime API trên revision bàn giao** Spring Boot và PostgreSQL 18.3 cô lập, dữ liệu tổng hợp. Thiếu JWT khi ghi sản phẩm trả 401. Customer và HTX khác gian hàng bị từ chối với 403. HTX chủ sở hữu tạo sản phẩm ở `PENDING`, chỉnh sửa, tải ảnh, gắn và đặt ảnh chính thành công. Admin tạo thay HTX thành công, sản phẩm ở `APPROVED`. Các thao tác trên ảnh tạm, gallery và đánh giá của tài khoản khác bị từ chối. Xuất Excel được giới hạn theo gian hàng. Tạo và sửa đánh giá chính chủ thành công.
- **Runtime trình duyệt trên revision bàn giao** Chi tiết sản phẩm và thông tin HTX hiển thị cho khách. Customer đăng nhập và lưu thay đổi đánh giá chính chủ. Nội dung đã lưu hiển thị lại sau tải trang.
- **Runtime đã chứng minh ở bản chuẩn bị trước khi mở rộng** Customer giữ phiên sau tải lại, khi JWT hết hạn trình duyệt điều hướng về đăng nhập. HTX đã xác minh đăng nhập và xem hồ sơ. Bản commit này đã chạy lại regression cho hồ sơ, danh mục, điện thoại, xuất Excel và JWT hết hạn.
- **E2E còn thiếu** `Not Verified` cho giao diện Admin và HTX đang chờ duyệt, đăng ký HTX qua biểu mẫu chính thức, tải/xóa đính kèm chat và xóa liên module qua UI, xuất Excel từ UI, nhận thông báo SSE trực tiếp. PostgreSQL cô lập dùng schema khởi tạo với dữ liệu tổng hợp.

### Chặn nghiệm thu

- Các phát hiện Critical và High của vòng 1 đã có sửa đổi và bằng chứng kiểm thử. Medium-2 còn một phần ngoài phạm vi. Chờ Antigravity review vòng 2 và Project Owner nghiệm thu.
- Đã cập nhật `TASKS.md`, `PROGRESS.md`, `BUGS.md`, `CHANGELOG.md`, `ARCHITECTURE.md` và đặc tả API sản phẩm. Trạng thái tiếp tục là `Review`. Hai báo cáo handoff nằm trong workspace và file Reviewer vòng 1 giữ nguyên.

---

## Lịch sử bàn giao vòng 1 — TASK-001 (Chuẩn hóa xác thực JWT, Spring Security & Ổn định hóa sau Multi-Agent)

- **Chế độ:** `DEV_REVIEW` | **Vòng review hiện tại:** `Vòng 1`
- **Thời gian:** `2026-12-16 09:50` | **Trạng thái bàn giao:** `Review`
- **Git Branch & Revision được review:**
  - **Branch:** `feat/task-001-spring-security-jwt`
  - **Baseline trước `TASK-001`/`TASK-002`:** `350259e` (`chore: initialize monorepo baseline and externalize secrets`)
  - **Revision đóng băng để review (HEAD):** `e3bb1d70fd9ffba10db499a87a11315c4ede1d2f` (`e3bb1d7`)
  - *(Lưu ý phạm vi diff: nhánh gồm chuỗi commit `da24441` → `e49a204` → `6035f5f` → `e3bb1d7` thuộc phạm vi `TASK-002`/`TASK-001`; commit `0a35bbe` là tài liệu quy tắc AI tách riêng ngoài phạm vi code `TASK-001`. Developer **dừng chỉnh sửa code** kể từ revision `e3bb1d7` cho tới khi nhận được `docs/handoffs/TASK-001-REVIEW.md`.)*
- **Phạm vi (`Locked Scope`):**
  - Backend: `task/pom.xml`, `task/src/main/java/com/example/task/config/security/**`, `task/src/main/java/com/example/task/users/**`, `task/src/main/resources/application.properties`, `task/src/test/resources/application.properties`, `task/src/test/java/com/example/task/users/controller/UserControllerSecurityTest.java`, `task/src/test/java/com/example/task/ProductMediaAndRichTextTests.java`
  - Frontend: `HTX-FE/src/lib/apiClient.ts`, `HTX-FE/src/features/auth/**`, `HTX-FE/src/features/stores/services/store.service.ts`, `HTX-FE/src/features/cooperatives/services/cooperative.service.ts`, `HTX-FE/src/features/products/{hooks/useProducts.ts,services/product.service.ts}`, `HTX-FE/src/features/{profile,admin-users}/services/*.ts`
  - Tài liệu tổng hợp (chỉ Developer cập nhật): `docs/TASKS.md`, `docs/PROGRESS.md`, `docs/BUGS.md`, `docs/CHANGELOG.md`

---

### 1. Danh sách file thay đổi & Tóm tắt giải pháp

#### 1.1. Thay đổi tại commit ổn định hóa mới nhất (`e3bb1d7`)
- **Backend — Bảo mật & API công khai:**
  - `task/src/main/java/com/example/task/config/security/SecurityConfig.java` — Sửa thứ tự matcher (`GET /api/users/public-stores` công khai; đặt `/api/users/cooperatives` và `/api/products/{manage,moderation,export,import/template}` yêu cầu xác thực **trước** matcher wildcard/path-variable `permitAll()`); bổ sung `FilterRegistrationBean<JwtAuthenticationFilter>` với `setEnabled(false)` tránh Servlet container đăng ký trùng filter ngoài Spring Security chain.
  - `task/src/main/java/com/example/task/users/controller/UserController.java` — Bổ sung `GET /api/users/public-stores` trả danh sách gian hàng HTX đã xác thực bằng `UserResponse.publicView`; chỉnh `POST /api/users` cấp kèm JWT (`AuthLoginResponse` / token) khi đăng ký Customer thành công để phiên sau đăng ký hoạt động liên tục.
  - `task/src/main/java/com/example/task/users/dto/response/UserResponse.java` — Bổ sung factory `publicView(User)` ẩn trường nhạy cảm `verificationFileUrl` cho endpoint công khai.
  - `task/src/main/java/com/example/task/users/service/UserService.java` — Bổ sung truy vấn danh sách HTX `ACTIVE` + `isVerified=true` phục vụ `/api/users/public-stores`.
  - `task/src/main/resources/application.properties` & `task/src/test/resources/application.properties` — Bổ sung `spring.config.import=optional:file:.env[.properties]` (và cấu hình tương ứng cho test) để nạp biến môi trường an toàn.
  - `task/src/test/java/com/example/task/users/controller/UserControllerSecurityTest.java` — Mở rộng kiểm thử bảo mật (7 test: không lộ `password`, phân quyền `requireAdmin`/`requireSelfOrAdmin`, `public-stores` ẩn `verificationFileUrl`, cấp JWT khi đăng ký Customer).
  - `task/src/test/java/com/example/task/ProductMediaAndRichTextTests.java` — Đồng bộ test rollback phù hợp với cơ chế tự sinh mã sản phẩm `V10`.
- **Frontend — Khôi phục `AuthProvider`, Bearer JWT & Trang công khai:**
  - `HTX-FE/src/features/auth/context/authContextStore.ts` *(file mới)*, `AuthContext.tsx`, `useAuth.ts` — Tách `AuthContext` sang module riêng biệt để Vite React Fast Refresh không tái tạo object Context khác tham chiếu, xử lý dứt điểm lỗi `Error: useAuth must be used within an AuthProvider` tại `AuthGuard`; đồng bộ cơ chế tự đăng xuất sạch khi nhận HTTP `401`.
  - `HTX-FE/src/lib/apiClient.ts` — Bổ sung phát sự kiện/callback xử lý HTTP `401` (hết hạn phiên JWT) và helper `buildAuthHeaders()` gắn `Authorization: Bearer <token>` cho các request `fetch` tải file/binary.
  - `HTX-FE/src/features/auth/services/auth.service.ts` — Lưu JWT trả về sau đăng ký Customer; đồng bộ contract Auth mới.
  - `HTX-FE/src/features/stores/services/store.service.ts`, `HTX-FE/src/features/cooperatives/services/cooperative.service.ts`, `HTX-FE/src/features/products/hooks/useProducts.ts` — Chuyển luồng đọc danh sách gian hàng HTX công khai sang `GET /api/users/public-stores` (khắc phục lỗi 401/403 tại `/`, `/products`, `/stores`, `/contact`, `/products/:id`).
  - `HTX-FE/src/features/products/services/product.service.ts` — Gắn `buildAuthHeaders()` cho tải template & xuất Excel sản phẩm.
  - `HTX-FE/src/features/profile/services/profile.service.ts` & `HTX-FE/src/features/admin-users/services/adminUser.service.ts` — Gỡ các trường `email`/`status` dư thừa không thuộc DTO `UpdateUserProfileRequest` khi gọi `PUT /api/users/{id}`.
- **Tài liệu tổng hợp:** `docs/TASKS.md`, `docs/PROGRESS.md`, `docs/BUGS.md`, `docs/CHANGELOG.md` — Cập nhật hiện trạng ổn định hóa, lỗi `BUG-R06`..`BUG-R09` và `Test Evidence`.

#### 1.2. Các commit nền trước đó trên cùng nhánh (`da24441`, `e49a204`, `6035f5f`)
- Đã triển khai `UserResponse` DTO, kiểm tra quyền trên `UserController`, `JwtService`, `JwtAuthenticationFilter`, `SecurityConfig`, `AuthLoginResponse`, chuyển toàn bộ `fetch` trực tiếp sang Bearer JWT (loại bỏ tin tưởng `X-Auth-User-Id` từ client). Reviewer có thể đối chiếu tổng thể qua `git diff 350259e..e3bb1d7 -- task/ HTX-FE/` (bỏ qua commit tài liệu `0a35bbe`).

---

### 2. Bằng chứng kiểm thử thực tế (`Test Evidence`)
- **Backend Unit & Integration Tests (chạy thực tế trước khi chốt commit `e3bb1d7`):**
  - Lệnh: `.\mvnw.cmd test` trên JDK 25 (kèm `-DargLine=-javaagent:<byte-buddy-agent-1.17.8.jar>`).
  - Kết quả: **91/91 tests pass (0 failures, 0 errors, 0 skipped)** trên toàn bộ 18 class test:
    - 11 Unit Test suites: **60/60 pass** (gồm `JwtServiceAndFilterTest` 4/4, `UserControllerSecurityTest` 7/7, `ProductCodeGeneratorServiceTest`, `ProductExcelServiceTest`, v.v.).
    - 7 Integration Test suites (`@SpringBootTest` + H2): **31/31 pass** (gồm `ProductMediaAndRichTextTests`, `ProductModerationIntegrationTests`, v.v.).
- **Frontend Static & Build Checks (chạy thực tế trước khi chốt commit `e3bb1d7`):**
  - `npm run typecheck` → **0 lỗi**.
  - `npm run lint` → **0 lỗi** (đã hết cảnh báo Fast Refresh trên `AuthContext.tsx`).
  - `npm run build` → **Thành công** (`✓ built in 33.32s`).
- **Kiểm thử Runtime (Trình duyệt + Backend chạy thật với PostgreSQL):**
  - **Trạng thái:** **`Not Verified`** *(môi trường sandbox không chạy kiểm thử E2E trực tiếp với PostgreSQL và trình duyệt của Project Owner; do đó `TASK-001` giữ nguyên trạng thái `Review`, **chưa** đánh dấu `Done` theo quy định mục 3 của `docs/AI_ROLES.md`).*

---

### 3. Các vấn đề chưa xử lý / Rủi ro / Điểm đề nghị Reviewer đặc biệt kiểm tra
1. **Runtime chưa kiểm chứng thực tế (`Not Verified`):** Cần kiểm thử thực tế trên trình duyệt + PostgreSQL các luồng: đăng nhập Admin/HTX/Customer, tải lại trang giữ phiên, tự logout khi token hết hạn (401), đăng ký Customer mới có JWT, trang công khai khi chưa đăng nhập, tải/xuất Excel sản phẩm, và SSE realtime `/api/notifications/stream`.
2. **Bảo mật `SecurityConfig` & JWT:** Đề nghị Reviewer kiểm tra kỹ thứ tự `requestMatchers`, các endpoint công khai vs. bảo vệ, việc loại bỏ hoàn toàn tin tưởng header `X-Auth-User-Id` từ client, kiểm soát IDOR trên `UserController` và khả năng rò rỉ trường nhạy cảm trong `UserResponse`.
3. **Chưa merge vào `main`:** Nhánh `feat/task-001-spring-security-jwt` chỉ mới commit cục bộ, giữ nguyên chờ kết quả `PASS` từ AI Reviewer độc lập, nghiệm thu runtime và phê duyệt merge của Project Owner.
4. **Không nằm trong phạm vi review này:** `TASK-007` (Quên mật khẩu — đang `Blocked` theo chỉ đạo PO) và `TASK-005` (Flyway Migration — đang `Todo`).
