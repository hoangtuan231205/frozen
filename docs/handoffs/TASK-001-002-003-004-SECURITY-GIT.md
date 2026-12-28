# BÁO CÁO BÀN GIAO CHUỖI TIỀN ĐỀ BẢO MẬT & GIT (`TASK-003`, `TASK-004`, `TASK-011`, `TASK-002`, `TASK-001`)

> **Ngày:** 2026-12-14  
> **Điều phối:** AI Tech Lead  
> **Trạng thái:** Đã hoàn tất chuỗi tiền đề và **dừng lại trước `TASK-007`** theo đúng phê duyệt của Project Owner.  
> **Git:** Đã commit cục bộ theo từng nhánh, **chưa merge vào `main`**, **chưa `git push`**.

## 1. Tóm tắt công việc đã thực hiện

1. **`TASK-003` (Tách biến môi trường & bảo vệ secret):**
   - Tạo bản sao lưu cục bộ ngoài repo tại `%TEMP%\htx-task003-backup\application.properties.bak`.
   - Tách `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `APP_REALTIME_SECRET`, `APP_JWT_SECRET`, `APP_JWT_EXPIRATION_MS`, `APP_CORS_ALLOWED_ORIGINS` trong `task/src/main/resources/application.properties`.
   - Tạo `application-dev.properties` (`show-sql=true`), `application-prod.properties` (`show-sql=false`, không fallback secret mặc định), `.env.example` (chỉ placeholder), và `.gitignore` chuẩn (`.env*`, `!.env.example`, `uploads/`, `target/`, `node_modules/`, `dist/`).
2. **`TASK-004` (Khởi tạo Git Baseline — Monorepo `HTX/`):**
   - Di chuyển thư mục `task/.git` trống ra `%TEMP%\htx-task003-backup\task-empty-git`.
   - Khởi tạo Monorepo trên nhánh `main` và tạo baseline commit `350259e`.
3. **`TASK-011` (Kiểm thử Baseline):**
   - Backend `mvnw.cmd test-compile` biên dịch sạch 16/16 file test baseline (`BUILD SUCCESS`).
   - *Lưu ý môi trường:* Lệnh chạy gộp toàn bộ 16 integration test hoặc `npm run typecheck` vượt ngưỡng timeout 30s của shell tool; đã tách chạy kiểm chứng theo nhóm test cụ thể và `npx eslint` trên file thay đổi.
4. **`TASK-002` (DTO `UserResponse`, chặn mass-assignment & phân quyền `/api/users/**`):**
   - Nhánh: `fix/task-002-user-dto-and-access-control` (commit `da24441`).
   - Thêm `@JsonProperty(access = JsonProperty.Access.WRITE_ONLY)` trên `User.password`.
   - Tạo `UserResponse`, `UpdateUserProfileRequest`, `ActorAccessValidator.requireSelfOrAdmin`, `UserService.updateUserProfile`.
   - Cập nhật `UserController` trả `UserResponse` và bắt buộc `requireAdmin` / `requireSelfOrAdmin`.
5. **`TASK-001` (Spring Security + JWT Bearer — BE & FE):**
   - Nhánh: `feat/task-001-spring-security-jwt`.
   - Bổ sung `spring-boot-starter-security` vào `task/pom.xml`.
   - Tạo `JwtService` (HS256), `JwtAuthenticationFilter` (xác thực Bearer JWT và **tước bỏ hoàn toàn header `X-Auth-User-Id` do client tự gửi**), `SecurityConfig` (stateless JWT, CORS từ env, `hasRole("ADMIN")` cho endpoint quản trị, trả JSON `401`/`403`), `AuthLoginResponse`.
   - Cập nhật `HTX-FE/src/lib/apiClient.ts`, `auth.service.ts`, `AuthContext.tsx` chuyển sang `Authorization: Bearer <token>` và xóa token khi `logout`.

## 2. Bằng chứng kiểm thử (`Test Evidence`)
- `UserControllerSecurityTest`: **5/5 pass** (`BUILD SUCCESS`).
- `JwtServiceAndFilterTest`: **4/4 pass** (`BUILD SUCCESS`).
- Tổng nhóm Security Unit Tests: **9/9 pass**, 0 failures, 0 errors.
- Frontend `npx eslint` trên 3 file thay đổi (`apiClient.ts`, `auth.service.ts`, `AuthContext.tsx`): **0 errors** (1 warning có sẵn của `react-refresh` trên `AuthContext`).

## 3. Hạng mục tồn đọng / Lưu ý nghiệm thu
- Chưa merge nhánh `fix/task-002-user-dto-and-access-control` và `feat/task-001-spring-security-jwt` vào `main` (chờ PO review & phê duyệt merge).
- Cần chạy trọn bộ Integration Test (H2) và `npm run build` trực tiếp trên terminal cục bộ (không bị giới hạn 30s) để nghiệm thu đầy đủ hồi quy trước khi mở khóa triển khai `TASK-007`.
