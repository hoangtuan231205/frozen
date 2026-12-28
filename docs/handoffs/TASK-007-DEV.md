# Báo cáo Developer — TASK-007 (Vòng 2 / 2 — Khắc phục toàn bộ phát hiện Review Vòng 1)

- **Chế độ:** `DEV_REVIEW` | **Vòng review hiện tại:** `Vòng 2 / 2` *(vòng cuối theo quy định)*
- **Developer:** `Antigravity` | **Reviewer độc lập:** `Codex`
- **Thời gian bàn giao Vòng 2:** `2026-12-16` | **Trạng thái bàn giao:** `Review`
- **Git Branch & Revision được review:**
  - **Branch:** `feat/task-007-password-reset`
  - **Source Baseline (`TASK-001` đã review):** `0d886b34defa02bbe580a6ff7158399c9afa420a` (`0d886b3`)
  - **Commit cha thực tế (QA docs `TASK-001`/`TASK-002`):** `42d8668b75d130bd0ab42eca97126efe21577958` (`42d8668`)
  - **Revision đã review Vòng 1 (`FAIL`):** `6e796cd10c8935de50a576afe2fbea1d6f1a614b` (`6e796cd`)
  - **Revision đóng băng cho Vòng 2 (HEAD):** `c5489d8da456ea2e671a803c3df7824400d781d6` (`c5489d8`)
  - **Lệnh kiểm tra diff Vòng 1 → Vòng 2:** `git diff 6e796cd..c5489d8` *(45 files changed, 2671 insertions, 459 deletions)*
  - **Lệnh kiểm tra toàn bộ diff `TASK-007`:** `git diff 42d8668..c5489d8`
  - *(Developer **dừng chỉnh sửa source code** từ revision `c5489d8` cho tới khi nhận kết quả Review Vòng 2 từ Codex và quyết định của Project Owner.)*
- **Phạm vi (`Locked Scope`):** Tuân thủ đúng phần mở rộng được Project Owner phê duyệt cho Vòng 2 tại [docs/TASKS.md](../TASKS.md#task-007). Không sửa `BUG-R13`, `BUG-R14`, `BUG-R15`; giữ nguyên `TASK-001`/`TASK-002` ở trạng thái `Review`; giữ nguyên `V11` và `V12`; không sửa `docs/handoffs/TASK-007-REVIEW.md`.

---

## 1. Bảng đối chiếu xử lý toàn bộ phát hiện Review Vòng 1

| Finding ID | Mức độ | Trạng thái | Tóm tắt giải pháp & Vị trí mã nguồn | Bằng chứng kiểm thử |
|---|---|---|---|---|
| **TASK007-H1** | High | **Fixed** | Tách hoàn toàn gửi SMTP khỏi HTTP thread và DB transaction: bật `@EnableAsync` + executor giới hạn hàng đợi `passwordResetMailExecutor` (`TaskApplication.java`); gửi email sau commit qua `PasswordResetMailAsyncListener` (`@TransactionalEventListener(AFTER_COMMIT)`) lắng nghe `PasswordResetMailDispatchEvent`. Mọi email hợp lệ cú pháp (tồn tại, không tồn tại, chưa xác minh, `LOCKED`, `DELETED`, kể cả khi SMTP lỗi/timeout/đầy hàng đợi) đều trả `200 OK` đồng nhất (không dùng `Thread.sleep`). Nếu gửi thất bại/bị từ chối, listener chỉ thu hồi đúng `sessionId` đang `OTP_PENDING` (`revokeSpecificSessionIfPending`), ghi telemetry nội bộ không chứa PII/OTP/email (`sentCount`, `failedCount`, `rejectedCount`). | `PasswordResetFlowIntegrationTest.requestOtpReturnsUniform200WhenSmtpFailsAndRevokesOnlyFailedSession` (so sánh status/body/header giữa SMTP lỗi vs email không tồn tại, xác nhận chỉ phiên lỗi bị `REVOKED`, telemetry tăng, không ảnh hưởng phiên mới). |
| **TASK007-H2** | High | **Fixed** | Bổ sung `V13__email_verification_and_security_hardening.sql` (giữ nguyên `V11`, `V12`): thêm `users.email_verified_at TIMESTAMPTZ NULL` (không tự đánh dấu tài khoản legacy) và `users.email_verification_required BOOLEAN NOT NULL DEFAULT FALSE`, cùng bảng `email_verification_sessions`. Đăng ký mới Customer (`POST /api/users` trả `accessToken = null`) và HTX yêu cầu xác minh email OTP trước khi đăng nhập lần đầu (`EmailVerificationController`/`EmailVerificationService`, chỉ mở 2 endpoint public `request-registration-otp`, `verify-registration`). Tài khoản legacy vẫn đăng nhập bình thường và xác minh qua Hồ sơ (`request-account-otp`, `verify-account` yêu cầu JWT hợp lệ + nhập lại mật khẩu hiện tại + OTP). `PasswordResetService` yêu cầu `emailVerifiedAt != null` ở mọi bước và chặn email trùng không phân biệt hoa/thường (`findAllByEmailIgnoreCase`). Tách domain HMAC (`email-verify:` vs `pwd-reset-otp:`) chống dùng chéo OTP. Đổi email trong `UserService.updateUser` xóa `emailVerifiedAt` và thu hồi toàn bộ phiên reset/verification/JWT/SSE. FE bổ sung `EmailVerificationCard.tsx` cho `RegisterPage`, `HTXRegistrationSuccessPage`, `ProfileForm`. | `PasswordResetFlowIntegrationTest` (`emailVerificationRegistrationAndLegacyAccountFlowAndCrossPurposeOtpBlocked`), `UserControllerSecurityTest` (`registerCustomerRequiresEmailVerificationWithoutIssuingJwt`), `CooperativeApprovalTests` & `CooperativeRegistrationTests` (chặn login trước xác minh, cho login sau xác minh). |
| **TASK007-M1** | Medium | **Fixed** | Thống nhất thứ tự khóa DB **`User` trước (`findByIdForUpdate`) → `Session` sau** trên toàn bộ luồng `requestOtp`, `verifyOtp`, `confirmPasswordReset` (`PasswordResetService.java`) và `EmailVerificationService.java`. Trong `confirmPasswordReset`, đọc `userId` nhẹ (`findUserIdByResetTokenHash`), khóa `User` trước rồi mới đọc và khóa `Session` (`findByResetTokenHashAndUserIdForUpdate`). Bổ sung `@OnDelete(CASCADE)` trên `PasswordResetRequest.user` và `EmailVerificationSession.user` đồng bộ DDL H2 với `V12`/`V13`. | `PasswordResetFlowIntegrationTest.concurrentRequestAndConfirmFollowsConsistentUserFirstLockOrder` (chạy đồng thời `request-otp` và `confirm`, không deadlock/rollback bất thường, kết thúc nhất quán). |
| **TASK007-M2** | Medium | **Fixed** | Viết lại `PasswordResetRateLimiter.java`: luôn kiểm tra hạn mức IP **trước** khi cấp phát bucket email; giới hạn tổng số bucket bằng `maxBuckets` (cấu hình được qua `app.password-reset.max-buckets`, mặc định `10000`), chỉ dọn các bucket đã hết hạn/rỗng (`evictExpiredBuckets()`, tuyệt đối không đẩy bucket đang hoạt động), fail-closed (`429`) khi bộ nhớ đầy sau khi dọn; tích hợp dọn định kỳ trong `PasswordResetCleanupJob.java`. | `PasswordResetFlowIntegrationTest.rateLimiterChecksIpBeforeEmailAndBoundsBucketsWithoutEvictingActiveOnes` (kiểm tra tổng số bucket và số bucket email bị giới hạn khi IP bị chặn, xác minh `evictExpiredBuckets` chỉ xóa bucket hết hạn). |
| **TASK007-M3** | Medium | **Fixed** | Gắn `@JsonProperty(access = JsonProperty.Access.READ_ONLY)` trên `tokenVersion`, `passwordChangedAt`, `emailVerifiedAt`, `emailVerificationRequired` trong `User.java`, đồng thời ép reset tường minh các trường bảo mật này về giá trị mặc định trong `UserService.createUser(...)`. | `UserControllerSecurityTest.registerCustomerIgnoresMassAssignedSecurityFields` (gửi payload chứa `tokenVersion=99`, `emailVerifiedAt`, `emailVerificationRequired=false`, xác nhận DB lưu `tokenVersion=0`, `emailVerifiedAt=null`, `emailVerificationRequired=true`). |
| **TASK007-M4** | Medium | **Fixed** | `PasswordResetContext.tsx` theo dõi `useLocation().pathname` và tự động gọi `clearSession()` ngay khi rời khỏi `/forgot-password` và `/reset-password`. `ResetPasswordPage.tsx` dọn sạch RAM session trong `useEffect` unmount cleanup, xóa chủ động khi hết hạn, và gắn `AbortController` cho request confirm. `ForgotPasswordPage.tsx` gắn `AbortController` + `mountedRef` để response trễ sau khi rời trang không thể ghi lại `resetToken` vào RAM. Không dùng `location.state`, `localStorage`, `sessionStorage`, URL, cookie hay `console.log`. | `npm run typecheck` (0 lỗi), `npm run lint` (0 lỗi, 0 warning mới), `npm run build` (`✓ built in 25.94s`). Runtime trình duyệt: `Not Verified`. |
| **TASK007-L1** | Low | **Fixed** | `JwtService.extractTokenVersion` chỉ mặc định `0L` khi claim `"ver"` **vắng mặt** (`!claims.containsKey("ver")`). Từ chối tường minh `ver: null`, chuỗi, số thực (`1.5`), số âm (`-1`), boolean, hoặc số nguyên tràn `Long`. | `JwtServiceAndFilterTest` (test fixture JWT ký thật cho mọi biến thể `ver` không hợp lệ: `null`, string `"1"`, float `1.5`, negative `-1`, boolean `true`, `BigInteger` tràn `Long`, và tương thích thiếu claim `ver` → `0L`). |
| **TASK007-L2** | Low | **Fixed** | Thay thế `userRepository.findById(user.getId())` sau bước BCrypt trong `UserService.login(...)` bằng truy vấn scalar JPQL `userRepository.findActiveTokenVersionById(user.getId())` (`SELECT u.tokenVersion FROM User u WHERE u.id = :id AND u.status = 'ACTIVE'`), bỏ qua hoàn toàn Hibernate L1 persistence context / Open-in-View để đọc trực tiếp `tokenVersion` đã commit từ DB. | `PasswordResetFlowIntegrationTest.loginScalarTokenVersionQueryBypassesPersistenceContext` (xác minh trong cùng transaction có entity cache `tokenVersion = 0`, cập nhật ở transaction `REQUIRES_NEW` thành `1` vẫn bị `findById` trả `0` cũ nhưng `findActiveTokenVersionById` đọc đúng `1`). |
| **TASK007-O1** | High *(mở rộng phê duyệt)* | **Fixed** | Thu hồi hoàn toàn phiên SSE cũ: `RealtimeTokenService` chuyển sang token 4 phần `userId.tokenVersion.expiresAt.signature` (mặc định TTL `1800s`, từ chối token 3 phần cũ); `NotificationController.issueStreamToken` gắn `tokenVersion` hiện tại từ DB và `streamNotifications` đối chiếu `tokenVersion` với DB trước khi subscribe; `RealtimeNotificationPublisher` lưu `VersionedEmitter` (TTL `1800000ms`), chống race bằng `minValidVersionByUserId` và đóng mọi emitter phiên cũ (`version < newTokenVersion`) qua `@TransactionalEventListener(AFTER_COMMIT)` lắng nghe `UserCredentialsChangedEvent` (phát ra bởi cả `PasswordResetService.confirmPasswordReset` và `UserService.changePassword`). | `PasswordResetFlowIntegrationTest.sseTokenBindsTokenVersionAndPasswordResetClosesOldEmittersAndRejectsLegacyTokens` (xác minh token 3 phần bị từ chối, emitter phiên cũ bị đóng và không nhận sự kiện mới sau reset, stream token cũ bị 401, kết nối lại với JWT/stream token phiên mới hoạt động bình thường). |
| **TASK007-O2** | Low *(backlog)* | **Deferred (PO Approved)** | Ghi nhận vào backlog `TASK-009` và `TASK-010` theo chỉ đạo PO (không tự refactor dữ liệu email legacy hoặc quy tắc 72-byte đăng ký ngoài phạm vi; các điểm ảnh hưởng trực tiếp tới an toàn Password Reset / Email Verification như chặn email trùng không phân biệt hoa/thường đã được xử lý trong `TASK007-H2`). | Xem [docs/TASKS.md](../TASKS.md#task-009) và [docs/TASKS.md](../TASKS.md#task-010). |

---

## 2. API Contract mới bổ sung (Email Verification — `TASK007-H2`)

- **Public (chỉ 2 endpoint `POST` trong `SecurityConfig`):**
  - `POST /api/users/email-verification/request-registration-otp` — Body: `{ "email": "..." }`. Phản hồi `200 OK` đồng nhất, gửi OTP bất đồng bộ sau commit cho tài khoản mới chưa xác minh.
  - `POST /api/users/email-verification/verify-registration` — Body: `{ "email": "...", "otp": "123456" }`. Xác minh email cho tài khoản mới đăng ký (không tự đăng nhập, không cấp JWT).
- **Authenticated (yêu cầu Bearer JWT hợp lệ):**
  - `POST /api/users/email-verification/request-account-otp` — Body: `{ "currentPassword": "..." }`. Xác nhận lại mật khẩu hiện tại trước khi gửi OTP xác minh email cho tài khoản legacy trong Hồ sơ.
  - `POST /api/users/email-verification/verify-account` — Body: `{ "otp": "123456" }`. Đặt `emailVerifiedAt` cho tài khoản đang đăng nhập.
- **Thay đổi response đăng ký (`POST /api/users`):** Trả `accessToken: null`, `emailVerifiedAt: null`, `emailVerificationRequired: true` để buộc xác minh email qua OTP trước khi đăng nhập lần đầu.

---

## 3. Bằng chứng kiểm thử thực tế Vòng 2 (Test Evidence)

- **Backend full regression suite (19 test classes, H2 in-memory + Spring Security Filter Chain):**
  - Lệnh: `cd task; .\mvnw.cmd test "-DargLine=-javaagent:C:\Users\Admin\.m2\repository\net\bytebuddy\byte-buddy-agent\1.17.8\byte-buddy-agent-1.17.8.jar"`
  - Kết quả: **`Tests run: 112, Failures: 0, Errors: 0, Skipped: 0 — BUILD SUCCESS`**
    - `JwtServiceAndFilterTest`: `7/7 pass`
    - `PasswordResetFlowIntegrationTest`: `9/9 pass`
    - `UserControllerSecurityTest`: `7/7 pass`
    - `UserApiSecurityIntegrationTest`: `5/5 pass`
    - `CooperativeApprovalTests`: `5/5 pass`
    - `CooperativeRegistrationTests`: `4/4 pass`
    - `CooperativeListAndRealtimeNotificationTests`: `4/4 pass`
    - `NotificationServiceTest`: `9/9 pass`
    - Toàn bộ các suite khác (Category, Product, Order, Analytics): pass 100%.
- **Frontend static & build checks:**
  - `npm run typecheck` (`tsc -b --noEmit`): **PASS (0 errors)**
  - `npm run lint` (`eslint .`): **PASS (0 errors, 5 pre-existing warnings ở các file ngoài phạm vi `TASK-007`)**
  - `npm run build` (`tsc -b && vite build`): **PASS (`✓ built in 25.94s`)**

---

## 4. Nội dung chưa xác minh (Not Verified)

1. **Migration `V12` & `V13` trên PostgreSQL cô lập / thật:** Chỉ kiểm thử bằng H2 DDL + review SQL tĩnh (`V11`, `V12` giữ nguyên; chưa chạy migration lên DB dev đang vận hành theo đúng lệnh cấm của Project Owner).
2. **Gửi email qua SMTP thật (Gmail/Mailhog/SMTP server ngoài):** Trong suite tự động sử dụng `@MockitoBean PasswordResetMailSender` để kiểm thử đồng bộ/bất đồng bộ và mô phỏng lỗi SMTP.
3. **Kiểm thử E2E trên trình duyệt thật:** Chưa chạy kiểm thử thủ công/Playwright trên trình duyệt với FE + BE + PostgreSQL cô lập (bao gồm kiểm tra DevTools Network/Storage/SSE reconnect thực tế).

---
---

# Báo cáo Developer — TASK-007 (Vòng 1 / 2 — Lịch sử lưu trữ)

> *(Giữ nguyên nguyên văn báo cáo Vòng 1 để bảo toàn lịch sử review.)*

# Báo cáo Developer — TASK-007 (Quên mật khẩu & Đặt lại mật khẩu tự phục vụ qua OTP Email)

- **Chế độ:** `DEV_REVIEW` | **Vòng review hiện tại:** `Vòng 1 / 2`
- **Developer:** `Antigravity` | **Reviewer độc lập:** `Codex`
- **Thời gian:** `2026-12-16 13:47` | **Trạng thái bàn giao:** `Review`
- **Git Branch & Revision được review:**
  - **Branch:** `feat/task-007-password-reset`
  - **Source Baseline (`TASK-001` đã review):** `0d886b34defa02bbe580a6ff7158399c9afa420a` (`0d886b3`)
  - **Commit cha thực tế (commit riêng 5 file QA/handoff `TASK-001`/`TASK-002` trên nhánh `feat/task-001-spring-security-jwt`):** `42d8668b75d130bd0ab42eca97126efe21577958` (`42d8668`)
  - **Revision đóng băng để Codex review (HEAD):** `6e796cd10c8935de50a576afe2fbea1d6f1a614b` (`6e796cd`)
  - **Lệnh kiểm tra diff:** `git diff 42d8668..6e796cd` *(36 files changed, 2458 insertions, 170 deletions)*
  - *(Developer **dừng chỉnh sửa source code** từ revision `6e796cd` cho tới khi nhận được báo cáo `docs/handoffs/TASK-007-REVIEW.md` từ Codex.)*
- **Phạm vi (`Locked Scope`):** Đã ghi đầy đủ tại [TASK-007 trong docs/TASKS.md](../TASKS.md#task-007). Không sửa source code `TASK-001`/`TASK-002` ngoài phạm vi chồng lấn được Project Owner phê duyệt; giữ nguyên trạng thái `Review` và không tự sửa `BUG-R13`, `BUG-R14`, `BUG-R15`.

---

### 1. Tóm tắt giải pháp & Danh sách file thay đổi

#### 1.1. Database & Migration (`V12`, giữ nguyên `V11`)
- `task/src/main/resources/db/migration/V12__password_reset_otp_and_token_version.sql` *(file mới)*:
  - Giữ nguyên `V11__password_reset_requests.sql` theo nguyên tắc an toàn vì `PasswordResetRequest` đã có trong baseline `350259e` và Hibernate `ddl-auto=update` có thể đã tạo bảng `password_reset_requests` trên DB dev.
  - Bổ sung `users.token_version BIGINT NOT NULL DEFAULT 0` và `users.password_changed_at TIMESTAMP`.
  - Tạo bảng `password_reset_sessions` lưu phiên OTP + reset token (chỉ lưu `otp_hash` & `reset_token_hash`, tuyệt đối không lưu plaintext) cùng partial unique index cho `reset_token_hash` và các index phục vụ truy vấn/dọn dẹp.

#### 1.2. JWT Invalidation (`token_version` + claim `ver`) & Chống Race Condition
- `task/src/main/java/com/example/task/users/entity/User.java` — Thêm `tokenVersion` (mặc định `0L`) và `passwordChangedAt`.
- `task/src/main/java/com/example/task/config/security/JwtService.java` — Gắn claim `"ver"` vào JWT; tương thích ngược JWT cũ chưa có `"ver"` coi là `0L`; từ chối `ver < 0`.
- `task/src/main/java/com/example/task/config/security/JwtAuthenticationFilter.java` — Xác minh `claims.tokenVersion() == currentTokenVersion` từ DB trước khi đặt `SecurityContext`.
- `task/src/main/java/com/example/task/users/service/UserService.java` & `UserRepository.java`:
  - `login()`: tra cứu email không phân biệt hoa thường (`findByEmailIgnoreCase`), chụp `snapshotVersion` trước khi chạy BCrypt và kiểm tra lại `tokenVersion` + `status` sau BCrypt để ngăn request đăng nhập bằng mật khẩu cũ đồng thời với reset/changePassword nhận phiên mới hợp lệ.
  - `changePassword()`: `@Transactional` + `findByIdForUpdate`, kiểm tra giới hạn BCrypt (`6..72` UTF-8 bytes qua `validatePasswordForBcrypt`), tăng `tokenVersion` nguyên tử và cập nhật `passwordChangedAt`.

#### 1.3. Backend Password Reset OTP & SMTP
- `task/pom.xml` — Chỉ bổ sung `org.springframework.boot:spring-boot-starter-mail`.
- `task/src/main/java/com/example/task/enums/PasswordResetRequestStatus.java` — Chuyển sang các trạng thái tự phục vụ `OTP_PENDING`, `VERIFIED`, `CONSUMED`, `REVOKED`, `EXPIRED`.
- `task/src/main/java/com/example/task/users/entity/PasswordResetRequest.java` (`@Table(name = "password_reset_sessions")`), `PasswordResetRequestRepository.java`, `PasswordResetDtos.java` — Thay thế cấu trúc nháp Admin-ticket chưa sử dụng bằng mô hình OTP + Reset Token dùng một lần (có `@Lock(PESSIMISTIC_WRITE)` và truy vấn thu hồi/dọn dẹp).
- `task/src/main/java/com/example/task/users/service/PasswordResetRateLimiter.java` — Giới hạn tốc độ thread-safe theo cửa sổ trượt cho cả 3 endpoint (`request-otp`: cooldown 60s, 5 lần/giờ/email, 15 lần/giờ/IP; `verify-otp`: 15/email, 30/IP; `confirm`: 15/IP), kiểm tra **trước** khi tra cứu user để tránh lộ email tồn tại, ném `RateLimitExceededException` (HTTP `429`).
- `task/src/main/java/com/example/task/users/service/PasswordResetService.java`:
  - OTP 6 chữ số từ `SecureRandom`, TTL 300s, bảo vệ bằng HMAC-SHA256 với secret riêng (`app.password-reset.secret`) ràng buộc vào `userId + email + otpExpiresAt + expectedTokenVersion + otpCode`, so sánh constant-time (`MessageDigest.isEqual`).
  - `requestOtp`: phản hồi `200 OK` đồng nhất cho email tồn tại, không tồn tại, `LOCKED` và `DELETED`; thu hồi OTP/reset token cũ khi cấp OTP mới; rollback DB nếu gửi SMTP lỗi/timeout và trả lỗi (không báo thành công giả).
  - `verifyOtp`: `@Transactional(noRollbackFor = IllegalArgumentException.class)` + khóa bi quan đảm bảo `failed_attempts` tăng thực tế xuống DB dù trả HTTP `400`, tự chuyển `REVOKED` sau 5 lần sai, và chống 2 request đồng thời xác thực cùng 1 OTP; cấp `resetToken` 32 bytes Base64URL (TTL 600s), chỉ lưu hash.
  - `confirmPasswordReset`: khóa bi quan cả phiên reset lẫn bản ghi `User`; kiểm tra lại `status` không `LOCKED`/`DELETED`, `email` chưa thay đổi và `token_version` khớp; cập nhật mật khẩu BCrypt (`<= 72` bytes), tăng `token_version`, tiêu thụ token và thu hồi phiên khác trong cùng transaction; gửi email thông báo bảo mật qua `TransactionSynchronization#afterCommit()` (bọc try/catch để lỗi gửi mail không làm rollback mật khẩu đã đổi).
- `task/src/main/java/com/example/task/users/service/PasswordResetMailSender.java` & `SmtpPasswordResetMailSender.java` — Dùng `ObjectProvider<JavaMailSender>`, không bao giờ log OTP/resetToken, cấu hình timeout SMTP (`5000ms`), fail-fast nếu chưa cấu hình SMTP khi gửi OTP.
- `task/src/main/java/com/example/task/users/service/PasswordResetCleanupJob.java` — `@Scheduled` định kỳ xóa phiên hết hạn/kết thúc quá `24h` (cấu hình được) tránh lưu PII vô thời hạn.
- `task/src/main/java/com/example/task/users/controller/PasswordResetController.java` — 3 endpoint `POST /api/users/password-reset/{request-otp,verify-otp,confirm}`, chỉ lấy IP từ `httpRequest.getRemoteAddr()` (không tin `X-Forwarded-For`).
- `task/src/main/java/com/example/task/config/security/SecurityConfig.java` — Chỉ `.permitAll()` đúng 3 endpoint `POST` trên.
- `task/src/main/resources/{application.properties,application-prod.properties}`, `task/src/test/resources/application.properties`, `.env.example` — Cấu hình toàn bộ tham số qua biến môi trường, không hardcode secret/SMTP credential (`application-prod.properties` bắt buộc `APP_PASSWORD_RESET_SECRET`, `MAIL_HOST`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`).

#### 1.4. Frontend (Lưu `resetToken` thuần RAM, không persistence)
- `HTX-FE/src/features/auth/context/{passwordResetStore.ts,PasswordResetContext.tsx}` & `HTX-FE/src/layouts/AuthLayout.tsx` — Context lưu phiên reset trong React state (RAM) phạm vi `AuthLayout`; không ghi vào `localStorage`, `sessionStorage`, `location.state`, URL, cookie hay `console.log`; tải lại trang (F5), hủy luồng hoặc đặt lại thành công sẽ tự xóa sạch dữ liệu nhạy cảm.
- `HTX-FE/src/features/auth/schemas/auth.schema.ts` — Bổ sung `forgotPasswordEmailSchema` (định dạng email chuẩn), `verifyPasswordResetOtpSchema` (6 chữ số), `resetPasswordSchema` (6 ký tự .. 72 UTF-8 bytes & khớp xác nhận).
- `HTX-FE/src/features/auth/services/auth.service.ts` — Bổ sung `requestPasswordResetOtp`, `verifyPasswordResetOtp`, `confirmPasswordReset` kèm timeout 15s (`AbortController`).
- `HTX-FE/src/features/auth/pages/{ForgotPasswordPage.tsx,ResetPasswordPage.tsx,LoginPage.tsx}` — Thay `PlaceholderPage` bằng giao diện 2 bước (Email → OTP 6 số + đếm ngược 60s + gửi lại) và trang đặt lại mật khẩu có bảo vệ phiên RAM (truy cập trực tiếp `/reset-password` hoặc F5 hiển thị hướng dẫn quay lại `/forgot-password`); sau khi đặt lại thành công chuyển về `/login` kèm banner thành công, **không** tự động đăng nhập.

---

### 2. API Contract & Cấu hình môi trường

| Method & Path | Public | Request Body | Response `200 OK` | Lỗi chính |
|---|---|---|---|---|
| `POST /api/users/password-reset/request-otp` | Có | `{"email":"..."}` | `{"message":"Nếu email đã đăng ký và hợp lệ, mã OTP đã được gửi tới hộp thư của bạn.","resendAfterSeconds":60}` | `400` email sai định dạng; `429` cooldown/rate-limit; `409` lỗi/timeout SMTP |
| `POST /api/users/password-reset/verify-otp` | Có | `{"email":"...","otp":"123456"}` | `{"resetToken":"...","expiresInSeconds":600}` | `400` OTP sai/hết hạn/revoked; `429` rate-limit |
| `POST /api/users/password-reset/confirm` | Có | `{"resetToken":"...","newPassword":"...","confirmNewPassword":"..."}` | `{"message":"Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại bằng mật khẩu mới."}` | `400` token sai/hết hạn/đã dùng hoặc mật khẩu không hợp lệ; `429` rate-limit |

**Biến môi trường bổ sung (xem `.env.example`):** `APP_PASSWORD_RESET_SECRET`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`, `MAIL_SMTP_AUTH`, `MAIL_STARTTLS` (và các biến tùy chỉnh TTL/limit trong `application.properties`).

---

### 3. Bằng chứng kiểm thử thực tế (`Test Evidence`)

- **Backend Unit & Integration Tests (đã chạy thực tế trên `6e796cd`):**
  - Lệnh: `cd task; .\mvnw.cmd test "-DargLine=-javaagent:C:\Users\Admin\.m2\repository\net\bytebuddy\byte-buddy-agent\1.17.8\byte-buddy-agent-1.17.8.jar"`
  - Kết quả: **111/111 tests pass (0 failures, 0 errors, 0 skipped)** trên toàn bộ 19 suites:
    - `JwtServiceAndFilterTest`: **6/6 pass** (bao gồm test từ chối JWT có `token_version` cũ).
    - `PasswordResetFlowIntegrationTest` *(chạy qua `springSecurityFilterChain` thật)*: **10/10 pass** — chống account enumeration (`ACTIVE`/`LOCKED`/`DELETED`/không tồn tại), `failed_attempts` lưu thực tế xuống DB và `REVOKED` sau 5 lần sai, luồng đầy đủ vô hiệu hóa JWT cũ + từ chối mật khẩu cũ + đăng nhập mật khẩu mới + sống sót khi mail cảnh báo lỗi, 2 request `verify-otp` đồng thời chỉ 1 thành công, 2 request `confirm` đồng thời chỉ 1 thành công, 4 request `request-otp` đồng thời chỉ 1 qua cooldown + bỏ qua `X-Forwarded-For` giả mạo, OTP mới thu hồi `resetToken` cũ, chặn khi khóa tài khoản hoặc đổi email giữa chừng, rollback DB khi SMTP lỗi/timeout, giới hạn BCrypt 72 bytes + `changePassword` tăng `token_version`, và `PasswordResetCleanupJob`.
    - Toàn bộ 17 suites regression khác (gồm `UserApiSecurityIntegrationTest` 4/4, `UserControllerSecurityTest` 7/7, `ProductModerationIntegrationTests` 7/7, `ProductMediaAndRichTextTests` 10/10...): **pass 100%**.
- **Frontend Static & Build Checks (đã chạy thực tế trên `6e796cd`):**
  - `npm run typecheck` → **PASS** (`EXIT=0`, 0 lỗi).
  - `npm run lint` → **PASS** (`EXIT=0`, 0 errors; 5 warnings sẵn có ở 3 file ngoài phạm vi `TASK-007`, 0 warning trên các file mới/sửa).
  - `npm run build` → **PASS** (`EXIT=0`, `✓ built in 21.80s`).
- **Kiểm thử Runtime E2E (Trình duyệt + PostgreSQL test chạy `V12` + SMTP thật/cục bộ):**
  - **Trạng thái:** **`Not Verified`** *(chưa chạy migration `V12` trên PostgreSQL test cục bộ, chưa gửi email qua SMTP server thật và chưa kiểm thử tương tác trực tiếp trên trình duyệt; do đó giữ trạng thái `Review`, chưa đánh dấu `Done` hay `Production Ready`).*

---

### 4. Giới hạn, Rủi ro bảo mật đã phát hiện & Đề xuất cho Project Owner

1. **Rủi ro chưa xác minh quyền sở hữu email khi đăng ký (chặn `Production Ready`):**
   - Hiện tại hệ thống cho phép đăng ký Customer (`POST /api/users`) và HTX (`POST /api/users/register-cooperative`) mà **chưa có bước xác minh quyền sở hữu email** (`email_verified` không tồn tại; `User.isVerified` chỉ là cờ xác thực pháp nhân của HTX, **không** đại diện cho email đã xác minh).
   - *Rủi ro:* Với tài khoản cũ hoặc tài khoản đăng ký nhầm email của người khác, chủ hộp thư email đó có thể dùng luồng Quên mật khẩu để đặt lại mật khẩu tài khoản.
   - *Đề xuất:* Bổ sung cột `email_verified` + luồng xác minh email khi đăng ký/đổi email (và chiến lược xác minh lại cho tài khoản hiện hữu) trong một task riêng trước khi gắn `Production Ready`.
2. **Tác động tới kết nối SSE realtime đang mở (`RealtimeNotificationPublisher`):**
   - Khi đặt lại hoặc đổi mật khẩu, `token_version` tăng lên sẽ **chặn ngay lập tức** mọi request API dùng JWT cũ và mọi yêu cầu lấy stream token mới (`POST /api/notifications/stream-token` trả `401`). Trên FE chuẩn, vòng poll thông báo 5s gặp `401` sẽ tự đăng xuất và đóng `EventSource`.
   - *Giới hạn:* Các kết nối `SseEmitter` **đã mở từ trước** (và HMAC stream token còn hạn vài phút đã cấp trước đó) chưa bị cưỡng chế ngắt từ server vì `RealtimeNotificationPublisher` và `RealtimeTokenService` nằm ngoài `Locked Scope` của `TASK-007`.
   - *Đề xuất:* Bổ sung sự kiện `PasswordChangedEvent` để `RealtimeNotificationPublisher.disconnectUser(userId)` đóng ngay toàn bộ `SseEmitter` cũ và gắn `tokenVersion` vào payload `RealtimeTokenService` trong task bảo mật tiếp theo.
3. **In-memory Rate Limiter:** `PasswordResetRateLimiter` dùng `ConcurrentHashMap` trong JVM (tương tự `ChatRateLimiter` hiện có) — phù hợp triển khai 1 instance hiện tại; nếu scale ngang nhiều instance sẽ cần Redis.
