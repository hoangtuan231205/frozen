# Báo cáo Review — TASK-001 (Vòng 1/2)

- **Mã task:** `TASK-001` *(kèm phạm vi tích hợp từ `TASK-002` trên cùng nhánh)*
- **Vòng review:** `Vòng 1 / 2`
- **Nhánh & Revision thực tế đã review:**
  - **Branch:** `feat/task-001-spring-security-jwt`
  - **Baseline:** `350259e`
  - **Revision đóng băng đã review:** `e3bb1d70fd9ffba10db499a87a11315c4ede1d2f` (`e3bb1d7`)
  - **Diff đã kiểm tra:** `git diff 350259e..e3bb1d7 -- task/ HTX-FE/` (33 files changed, 982 insertions, 143 deletions) cùng các thành phần phụ thuộc trực tiếp (`ProductController`, `ProductService`, `ProductImageController`, `MediaController`, `ReviewController`, `NotificationController`, `GlobalExceptionHandler`, `App.tsx`, `providers.tsx`, `AuthGuard.tsx`, `PermissionGuard.tsx`, `NotificationProvider.tsx`, `RegisterCooperativePage.tsx`).
- **Thời gian:** `2026-12-16 10:02`
- **Kết quả:** **`FAIL`** *(Không đạt tiêu chí nghiệm thu bắt buộc của `TASK-001` do còn 2 lỗi `Critical` về IDOR/giả mạo danh tính và rò rỉ PII công khai, 3 lỗi `High` về xử lý JWT hết hạn/validation SĐT/phân quyền export & category permissions, và thiếu kiểm thử integration cho `SecurityFilterChain`; ngoài ra kiểm thử runtime trình duyệt + PostgreSQL vẫn đang `Not Verified`.)*

---

## 1. Danh sách phát hiện theo mức độ nghiêm trọng

### 1.1. Critical (Lỗi đã xác nhận — bắt buộc sửa)

#### [Critical-1] Giả mạo danh tính Admin / người dùng khác qua request body & query param bất chấp JWT hợp lệ (IDOR / Privilege Escalation)
- **File & dòng:**
  - `task/src/main/java/com/example/task/products/controller/ProductController.java#L137-L161`
  - `task/src/main/java/com/example/task/products/service/ProductService.java#L176-L185`, `#L309-L318`
  - `task/src/main/java/com/example/task/products/controller/ProductImageController.java#L29-L61`
  - `task/src/main/java/com/example/task/media/controller/MediaController.java#L25-L54`
  - `task/src/main/java/com/example/task/reviews/controller/ReviewController.java#L41-L44` & `ReviewService.java#L87-L88`
- **Bằng chứng & bước tái hiện:**
  1. `JwtAuthenticationFilter` đã chặn giả mạo header `X-Auth-User-Id`, nhưng các controller phụ thuộc trực tiếp vẫn ưu tiên nhận diện actor từ body/query param của client:
     - `ProductController.create` (`#L141-L148`) và `ProductController.update` (`#L157-L159`) chỉ gán `request.setActingUserId(authUserId)` **khi `request.getActingUserId() == null`**.
     - Nếu bất kỳ tài khoản `COSTUMER` nào đăng nhập lấy JWT hợp lệ rồi gửi `POST /api/products` hoặc `PUT /api/products/{id}` kèm `"actingUserId": <id_cua_ADMIN>` trong JSON body, `ProductController` giữ nguyên `actingUserId` giả mạo và truyền vào `ProductService` → `isAdmin == true` → **Customer có thể tạo sản phẩm trạng thái `APPROVED` cho bất kỳ HTX nào hoặc chỉnh sửa sản phẩm của HTX bất kỳ**.
  2. `ProductImageController` (`POST/PATCH/PUT/DELETE /api/products/{productId}/images/**`) nhận hoàn toàn `@RequestParam Long currentUserId` từ client mà không đọc `authUserId` từ JWT → bất kỳ user nào có JWT đều có thể thêm/đặt ảnh chính/sắp xếp/xóa ảnh sản phẩm của HTX khác bằng `?currentUserId=<adminId|htxId>`.
  3. `MediaController` (`POST /api/media/upload`, `/upload-single`, `DELETE /api/media/temp/{token}`) nhận `@RequestParam("userId")` trực tiếp từ client mà không đối chiếu với JWT.
  4. `ReviewController.create` (`POST /api/reviews`) lấy `request.getUserId()` trực tiếp từ body mà không ép bằng `authUserId` từ JWT → user có thể đăng đánh giá mạo danh user khác.
- **Đề xuất sửa lỗi:**
  - Tại `ProductController.create` / `update`: **luôn ghi đè** `request.setActingUserId(authUserId)` từ danh tính JWT đã xác thực (không dùng `if (request.getActingUserId() == null)`), và chỉ cho phép `request.getUserId()` khác `authUserId` khi actor thực sự là `ADMIN` (đã kiểm tra trong `ProductService`).
  - Tại `ProductImageController`, `MediaController`, `ReviewController`: lấy `actorId` trực tiếp từ JWT (`@RequestHeader("X-Auth-User-Id")` đã được `JwtAuthenticationFilter` sanitize hoặc `Authentication#getPrincipal()`), bỏ tin tưởng `currentUserId`/`userId` từ client.

#### [Critical-2] Rò rỉ PII (`email`, `phone`, `role`, `status`) của mọi người dùng (`ADMIN`, `COSTUMER`, `HTX`) qua `GET /api/users/{id}` công khai
- **File & dòng:**
  - `task/src/main/java/com/example/task/config/security/SecurityConfig.java#L68-L77` (`GET /api/users/{id}` nằm trong `.permitAll()`)
  - `task/src/main/java/com/example/task/users/controller/UserController.java#L70-L87`
  - `task/src/main/java/com/example/task/users/dto/response/UserResponse.java#L57-L73`
- **Bằng chứng & bước tái hiện:**
  1. Gửi `GET /api/users/1`, `GET /api/users/2`, ... **không kèm JWT**.
  2. `SecurityConfig` cho qua (`.permitAll()`); `UserController.getUserById` không kiểm tra đối tượng có phải gian hàng HTX công khai hay không mà trả HTTP `200 OK` với `UserResponse.publicView(target)`.
  3. `UserResponse.publicView` vẫn trả nguyên `email`, `phone`, `fullName`, `role`, `status` của cả `ADMIN` và toàn bộ `COSTUMER` (kể cả tài khoản `PENDING`/`LOCKED`/`DELETED`).
- **Đề xuất sửa lỗi:**
  - Tách rõ endpoint công khai chỉ trả gian hàng HTX hợp lệ: `GET /api/users/public-stores/{id}` (trả `404` nếu không phải `role == HTX && status == ACTIVE && isVerified == true`) và cập nhật `store.service.ts#L35` gọi endpoint này.
  - Chuyển `GET /api/users/{id}` sang `.authenticated()` trong `SecurityConfig` và gọi `actorAccessValidator.requireSelfOrAdmin(actorId, id)` trong `UserController.getUserById` (hoặc bổ sung `GET /api/users/me`).

---

### 1.2. High (Lỗi đã xác nhận — cần sửa trước khi PASS)

#### [High-1] Tải lại trang với JWT hết hạn/không hợp lệ không bị đăng xuất và làm mất trường dữ liệu phiên (`AuthContext` + `GET /api/users/{id}` `permitAll`)
- **File & dòng:**
  - `HTX-FE/src/features/auth/context/AuthContext.tsx#L49-L75`
  - `task/src/main/java/com/example/task/config/security/JwtAuthenticationFilter.java#L47-L62`
  - `task/src/main/java/com/example/task/config/security/SecurityConfig.java#L71` & `UserController.java#L70-L87`
- **Bằng chứng & bước tái hiện:**
  1. Khi tải lại trang, `AuthContext` gọi `fetchUserById(storedId)` (`GET /api/users/{id}`) với `Authorization: Bearer <token_het_han>`.
  2. `JwtAuthenticationFilter` phát hiện token hết hạn nên không set `SecurityContext` (`verifiedUserId = null`) nhưng vẫn cho request đi tiếp.
  3. Vì `GET /api/users/{id}` là `.permitAll()`, `UserController.getUserById` trả **HTTP `200 OK`** (`UserResponse.publicView`) thay vì **`401 Unauthorized`**.
  4. `apiClient.ts#L99-L108` không phát sự kiện `santm:auth-unauthorized`; `AuthContext` vẫn set `isAuthenticated = true` với token đã chết và dữ liệu `publicView` bị thiếu `verificationFileUrl` / `categoryPermissionsReviewPending`. Người dùng chỉ bất ngờ văng lỗi 401 khi thao tác vào API bảo vệ sau đó.
- **Đề xuất sửa lỗi:**
  - Sau khi chuyển `GET /api/users/{id}` (hoặc tạo `GET /api/users/me` cho `AuthContext`) sang `.authenticated()` theo `[Critical-2]`, mọi request mang token hết hạn/không hợp lệ sẽ nhận đúng HTTP `401`, kích hoạt cơ chế đăng xuất sạch của `apiClient.ts` và `AuthContext.tsx`.

#### [High-2] Lỗi hồi quy validation & trùng số điện thoại trên `PUT /api/users/{id}` (`UserService.updateUserProfile`)
- **File & dòng:**
  - `task/src/main/java/com/example/task/users/service/UserService.java#L532-L548` *(so với `updateUser` cũ tại `#L227-L240`)*
  - `HTX-FE/src/utils/userDuplicateCheck.ts#L6-L13`
  - `HTX-FE/src/features/admin-users/services/adminUser.service.ts#L39-L41`, `HTX-FE/src/features/cooperatives/services/cooperative.service.ts#L198-L200`
- **Bằng chứng & bước tái hiện:**
  1. Commit `6035f5f` vô hiệu hóa `assertUniqueEmailAndPhone` ở FE với lý do Backend (`UserService`) sẽ kiểm tra trùng.
  2. Tuy nhiên `UserService.updateUserProfile` mới (commit `da24441`) chỉ viết `if (request.getPhone() != null) existingUser.setPhone(request.getPhone().trim());` — **bỏ mất hoàn toàn** kiểm tra định dạng `PHONE_10_DIGITS_PATTERN`, bỏ kiểm tra trùng `userRepository.existsByPhoneAndIdNot(normalizedPhone, id)` và bỏ xử lý chuỗi rỗng `""` → `null`.
  3. Gửi `PUT /api/users/{id}` với `"phone": "abc"` hoặc SĐT đang thuộc user khác sẽ lưu sai định dạng/trùng lặp (hoặc văng lỗi constraint thay vì 400 với thông báo nghiệp vụ rõ ràng).
- **Đề xuất sửa lỗi:** Khôi phục đầy đủ logic kiểm tra định dạng 10 chữ số, kiểm tra `existsByPhoneAndIdNot` và chuẩn hóa chuỗi rỗng trong `UserService.updateUserProfile`, kèm unit test.

#### [High-3] Thiếu phân quyền role & kiểm soát sở hữu trên `GET /api/products/export` và `GET /api/users/{id}/category-permissions`, `/{id}/allowed-categories`
- **File & dòng:**
  - `task/src/main/java/com/example/task/config/security/SecurityConfig.java#L61-L66`
  - `task/src/main/java/com/example/task/products/controller/ProductController.java#L179-L190`
  - `task/src/main/java/com/example/task/users/controller/UserController.java#L107-L117`
- **Bằng chứng & bước tái hiện:**
  1. `GET /api/products/export` chỉ gắn `.authenticated()` và method `exportExcel()` không nhận `authUserId`. Bất kỳ `COSTUMER` nào có JWT (hoặc HTX A truyền `?userId=<HTX_B>`) đều xuất được toàn bộ file Excel sản phẩm (bao gồm sản phẩm `INACTIVE`/`PENDING`/`REJECTED`) của toàn sàn hoặc HTX khác.
  2. `GET /api/users/{id}/category-permissions` và `GET /api/users/{id}/allowed-categories` không gọi `actorAccessValidator.requireSelfOrAdmin(actorId, id)`, cho phép bất kỳ tài khoản đã đăng nhập nào đọc toàn bộ lịch sử yêu cầu danh mục và lý do từ chối của HTX khác.
- **Đề xuất sửa lỗi:**
  - Trong `ProductController.exportExcel`: nhận `authUserId` từ JWT, kiểm tra `requireVerifiedHtxOrAdmin`, nếu là `HTX` thì bắt buộc ép phạm vi xuất về chính `authUserId` (bỏ qua `userId` truyền từ client); khóa thêm `hasAnyRole("ADMIN", "HTX")` ở `SecurityConfig` cho `/api/products/export` và `/api/products/import/template`.
  - Trong `UserController.getUserCategoryPermissions` và `getAllowedCategoriesForUser`: bắt buộc kiểm tra `actorAccessValidator.requireSelfOrAdmin(actorId, id)`.

---

### 1.3. Medium (Rủi ro kỹ thuật & thiếu sót kiểm thử — nên xử lý cùng vòng 2)

#### [Medium-1] Chưa có test Integration kiểm chứng `SecurityFilterChain` & chưa có unit test cho JWT hết hạn
- **File & dòng:** `task/src/test/java/com/example/task/config/security/JwtServiceAndFilterTest.java#L25-L104`, `task/src/test/java/com/example/task/users/controller/UserControllerSecurityTest.java#L28-L148`.
- **Bằng chứng:** Cả 2 lớp test đều dùng Mockito thuần (`@ExtendWith(MockitoExtension.class)`), không chạy qua `SecurityConfig` / `MockMvc`. Thứ tự `requestMatchers`, hành vi `401`/`403` thực tế của `SecurityFilterChain`, và trường hợp JWT hết hạn (`exp <= nowSec`) hoặc user `LOCKED`/`DELETED` đều chưa có test tự động bao phủ.
- **Đề xuất sửa lỗi:** Bổ sung test JWT hết hạn & user `LOCKED`/`DELETED` vào `JwtServiceAndFilterTest`, và bổ sung ít nhất 1 integration test (`@SpringBootTest` + `MockMvc` hoặc `@AutoConfigureMockMvc`) kiểm chứng `SecurityFilterChain` end-to-end (401 thiếu/hết hạn token, 403 sai role, chặn giả mạo `X-Auth-User-Id`, 200 cho `/api/users/public-stores`).

#### [Medium-2] Các lời gọi `fetch()` trực tiếp ở FE chưa kích hoạt tự động đăng xuất khi gặp HTTP `401`
- **File & dòng:** `HTX-FE/src/features/products/services/product.service.ts#L127,182,199`, `HTX-FE/src/features/categories/services/category.service.ts#L59`, `HTX-FE/src/features/chat/services/chat.service.ts#L185`, `HTX-FE/src/features/reviews/services/review.service.ts#L73`, `HTX-FE/src/features/statistics/htx/services/htxAnalytics.service.ts#L139`.
- **Bằng chứng:** Các hàm này đã chuyển sang gắn `buildAuthHeaders()` đúng chuẩn, nhưng không gọi cơ chế `clearAuthToken()` + `window.dispatchEvent(new Event("santm:auth-unauthorized"))` khi `response.status === 401` như `apiRequest()` ở `HTX-FE/src/lib/apiClient.ts#L99-L108`.
- **Đề xuất sửa lỗi:** Tách helper xử lý phản hồi `401` dùng chung trong `apiClient.ts` (hoặc tạo `authFetch()`) để mọi request tải file/plain-text có hành vi hết phiên nhất quán.

#### [Medium-3] Phòng thủ chiều sâu & dọn fallback thừa ở tầng Security/UserController
- **File & dòng:**
  - `task/src/main/java/com/example/task/config/security/JwtAuthenticationFilter.java#L69-L94`: `VerifiedUserRequestWrapper` mới override `getHeader` và `getHeaders`, chưa override `getHeaderNames` và `getIntHeader`.
  - `task/src/main/java/com/example/task/users/controller/UserController.java#L53,58,148,149,157,159,167,169`: Vẫn giữ nhánh fallback `headerUserId != null ? headerUserId : adminUserId` (hiện được che bởi `SecurityConfig` nhưng dễ gây rủi ro nếu matcher thay đổi về sau).
  - `task/src/main/java/com/example/task/config/security/JwtService.java#L31` & `application.properties#L12`: Có fallback secret cứng `dev-only-jwt-secret-key-minimum-32-characters-long` khi thiếu `APP_JWT_SECRET` — rủi ro nếu triển khai production quên cấu hình env.
- **Đề xuất sửa lỗi:** Override thêm `getHeaderNames`/`getIntHeader` trong `VerifiedUserRequestWrapper`; bỏ fallback sang `@RequestParam adminUserId` (chỉ tin `headerUserId` từ JWT); và ghi rõ/ràng buộc không dùng default JWT secret cho môi trường production.

---

## 2. Các hạng mục đã xác minh đạt yêu cầu (Positive Checks)

- **Kiến trúc `AuthProvider` / `AuthContext` / `useAuth` / `AuthGuard` / `Router`:** `App.tsx` bọc `<AppProviders><RouterProvider router={router} /></AppProviders>`, `providers.tsx` đặt `<AuthProvider>` ở lớp ngoài cùng, `authContextStore.ts` tách riêng `AuthContext` khỏi `AuthContext.tsx` và `useAuth.ts` import đúng cùng tham chiếu → giải quyết dứt điểm lỗi Fast Refresh (`BUG-R06`).
- **Không lộ `User.password`:** `User.java#L31` đã gắn `@JsonProperty(access = WRITE_ONLY)`, `UserResponse` và `AuthLoginResponse` đều không chứa trường `password`.
- **Chặn tự đăng ký `ADMIN`:** `UserService.createUser` (`#L95-L104`) từ chối `Roles.ADMIN`, ép `HTX` về `PENDING` (`isVerified = false`), và `UserController.createUser` chỉ cấp JWT khi `status == ACTIVE` (Customer).
- **SSE Realtime (`/api/notifications/stream`):** Luồng 2 bước nhất quán — `POST /api/notifications/stream-token` đi qua `apiRequest` (có Bearer JWT, được bảo vệ bởi `/api/**.authenticated()`) để lấy HMAC stream token ngắn hạn cho `EventSource(GET /api/notifications/stream?token=...)`, và `NotificationController.streamNotifications` xác thực lại bằng `realtimeTokenService.verifyToken(token)`.
- **Trùng lặp filter:** `SecurityConfig.java#L88-L92` đã đăng ký `FilterRegistrationBean<JwtAuthenticationFilter>` với `setEnabled(false)`, tránh chạy `JwtAuthenticationFilter` 2 lần.
- **Tính trung thực của `Test Evidence`:** Các con số kiểm thử tự động trong `TASK-001-DEV.md` khớp với kiểm thử độc lập của Reviewer; Developer đã trung thực đánh dấu kiểm thử runtime là `Not Verified` và giữ nguyên `Status = Review`.

---

## 3. Kết quả kiểm thử độc lập (Test Evidence của Reviewer)

| Hạng mục | Lệnh đã chạy (an toàn, chỉ đọc/test) | Kết quả thực tế |
|---|---|---|
| **Xác minh Git Revision** | `git rev-parse HEAD`, `git branch --show-current`, `git status --short` | `HEAD = e3bb1d70fd9ffba10db499a87a11315c4ede1d2f` trên `feat/task-001-spring-security-jwt`; working tree không sửa code nào (chỉ có `docs/handoffs/TASK-001-DEV.md`). |
| **FE Typecheck** | `cd HTX-FE; npm run typecheck` | **PASS** (`EXIT=0`, 0 lỗi). |
| **FE Lint** | `cd HTX-FE; npm run lint` | **PASS** (`EXIT=0`, 0 errors; 5 warnings Fast Refresh ở 3 file ngoài phạm vi `TASK-001`: `CommerceBadges.tsx`, `ProductSort.tsx`, `ProductDraftContext.tsx`; hết hoàn toàn warning trên `AuthContext.tsx`). |
| **BE Security & Integration Tests** | `cd task; .\mvnw.cmd test "-Dtest=JwtServiceAndFilterTest,UserControllerSecurityTest,ProductMediaAndRichTextTests" "-DargLine=-javaagent:...\byte-buddy-agent-1.17.8.jar"` | **PASS** — **21/21 tests pass** (0 failures, 0 errors, 0 skipped): `JwtServiceAndFilterTest` (4/4), `UserControllerSecurityTest` (7/7), `ProductMediaAndRichTextTests` (10/10, `@SpringBootTest` + H2). |

---

## 4. Các nội dung `Not Verified` (Rủi ro chưa xác minh runtime)

Do môi trường review độc lập không khởi chạy cặp ứng dụng thật (Backend Spring Boot kết nối PostgreSQL cục bộ + trình duyệt truy cập Vite dev server), các luồng runtime sau **chưa được xác minh (`Not Verified`)** và bắt buộc phải kiểm thử thực tế trước khi chuyển `TASK-001` sang `Done`:

1. Đăng nhập thật với 3 vai trò (`ADMIN`, `HTX` đã duyệt, `HTX` đang `PENDING`, `COSTUMER`), tải lại trang (F5) kiểm tra giữ phiên & quyền truy cập route (`AuthGuard` / `PermissionGuard`).
2. Đăng xuất, hết hạn token JWT (kiểm tra tự động đăng xuất khi nhận HTTP `401`) và điều hướng về trang đăng nhập.
3. Đăng ký `COSTUMER` mới (`POST /api/users` cấp JWT và giữ phiên khi F5) và đăng ký `HTX` mới (`POST /api/users/register-cooperative`).
4. Các trang công khai khi chưa đăng nhập (`/`, `/products`, `/products/:id`, `/stores`, `/stores/:id`, `/contact`).
5. Tải file mẫu Excel, xuất Excel sản phẩm/thống kê, tải đính kèm chat và xóa sản phẩm/danh mục/đánh giá với Bearer JWT.
6. Kết nối SSE realtime (`/api/notifications/stream-token` → `/api/notifications/stream`) và nhận thông báo live trên trình duyệt.
7. Toàn bộ 18/18 suite test Backend (Reviewer đã chạy độc lập 3 suite trọng tâm `21/21 pass`; 15 suite còn lại chưa chạy lại trong phiên này — tham chiếu kết quả `91/91` từ `TASK-001-DEV.md`).


---

# Báo cáo Review — TASK-001 (Vòng 2/2 — Vòng cuối)

- **Mã task:** `TASK-001` *(kèm phạm vi mở rộng đã được Project Owner phê duyệt ngày `2026-12-16`)*
- **Vòng review:** `Vòng 2 / 2` *(vòng review cuối cùng theo quy định `DEV_REVIEW` — không tự động kích hoạt vòng 3)*
- **Nhánh & Revision thực tế đã review:**
  - **Branch:** `feat/task-001-spring-security-jwt`
  - **Revision vòng 1:** `e3bb1d70fd9ffba10db499a87a11315c4ede1d2f` (`e3bb1d7`)
  - **Revision vòng 2 thực tế (HEAD):** `0d886b34defa02bbe580a6ff7158399c9afa420a` (`0d886b3`)
  - **Working tree lúc review:** sạch mã nguồn/cấu hình/tài liệu tổng hợp (chỉ có 2 file handoff `docs/handoffs/TASK-001-DEV.md` và `docs/handoffs/TASK-001-REVIEW.md`).
  - **Diff đã kiểm tra:** `git diff e3bb1d7..0d886b3 -- task/ HTX-FE/` (25 file code/test/config, `+537/-203` dòng) cùng các thành phần phụ thuộc trực tiếp (`ProductExcelService`, `ProductImageService`, `MediaUploadService`, `HTXProductListPage.tsx`, `ProductStatisticsPage.tsx`, `router.tsx`, `profile.service.ts`, `application-prod.properties`).
- **Thời gian:** `2026-12-16 10:38`
- **Kết quả vòng 2/2:** **`BLOCKED`**
  - **Phân tách rõ lý do:**
    - **Chất lượng mã nguồn, bảo mật & kiểm thử tự động trong `Locked Scope`: ĐẠT (0 lỗi `Critical`/`High` còn lại; 7/8 phát hiện vòng 1 đã `RESOLVED`, 1/8 là `Medium-2` đã `PARTIALLY RESOLVED` đúng `Locked Scope` và phần còn lại không phải lỗ hổng bảo mật).**
    - **Lý do chưa thể đóng dấu `PASS` theo DoD bắt buộc (`docs/AI_ROLES.md` mục 3):** Các luồng runtime E2E trọng yếu của Auth/Router/Excel UI/SSE realtime vẫn còn nhiều hạng mục **`Not Verified`** (cả phía Developer lẫn Reviewer độc lập chưa kiểm chứng trên DB dev thật & đầy đủ vai trò UI). Theo DoD bắt buộc của dự án, không được tự ý bỏ qua tiêu chí kiểm thử runtime cho thay đổi chạm vào Authentication/Authorization, `AuthProvider`, Router, `apiClient` và API contract — do đó giữ kết quả **`BLOCKED`** chờ Project Owner trực tiếp quyết định nghiệm thu runtime và xử lý technical debt `BUG-R13`.

---

## 1. Đối chiếu kết quả 8 phát hiện vòng 1

| Phát hiện vòng 1 | Trạng thái vòng 2 | Bằng chứng xác minh từ mã nguồn & kiểm thử độc lập |
|---|---|---|
| **Critical-1** (Giả mạo actor qua body/query trên Product, ProductImage, Media, Review) | **`RESOLVED`** | `ProductController` (`create`, `update`, `importExcel`, `getManagedProducts`, `approve`, `reject`, `resubmit`, `updateStatus`, `delete`, `getById`), `ProductImageController` (4 endpoint ghi), `MediaController` (3 endpoint) và `ReviewController` (4 endpoint ghi) đều lấy actor trực tiếp từ `@AuthenticationPrincipal Long`. `ProductRequest.actingUserId` gắn `@JsonIgnore` và luôn bị `ProductController` ghi đè bằng `requireAuthenticatedActor(authUserId)`; `ProductService` kiểm tra `actor` trước rồi mới kiểm tra `isAdmin \|\| owner.equals(actor)` (và xử lý an toàn `product.getUser() == null` tại `#L315`). `ReviewRequest` bỏ trường `userId` và gắn `@JsonIgnoreProperties("userId")`; `ReviewService.createReview` / `updateReview` ép dùng `actorId` qua `requireActiveUser`. `MediaUploadService` vẫn giữ quyền upload `ProductImageType.REVIEW` cho user hợp lệ và khóa quyền chủ ảnh tạm trên `cancelTempUpload`. FE `review.service.ts` đã bỏ gửi `userId`/`currentUserId`. Được xác minh độc lập bằng 4 bài MockMvc chạy qua `springSecurityFilterChain` trong `ProductModerationIntegrationTests` (**7/7 pass**). |
| **Critical-2** (Rò rỉ PII qua `GET /api/users/{id}` công khai) | **`RESOLVED`** | `SecurityConfig.java#L75-L85` đã gỡ `GET /api/users/{id}` khỏi `.permitAll()`, thay bằng `GET /api/users/public-stores/{id}`. `UserService.getPublicVerifiedStore` (`#L68-L78`) lọc chặt `role == HTX && status == ACTIVE && Boolean.TRUE.equals(isVerified)`, trả `404` cho Customer/Admin/HTX chưa duyệt. `UserController.getUserById` (`#L65-L70`) bắt buộc JWT + `requireSelfOrAdmin`. FE: `store.service.ts#L31-L42` chuyển sang `/api/users/public-stores/{id}` (xử lý `404 -> null`); `auth.service.ts#L73-L79` tách `fetchUserById` (chỉ còn 1 caller duy nhất là `useProductDetail.ts#L64` hiển thị thông tin gian hàng công khai) sang `/api/users/public-stores/${userId}`, còn `fetchAccountById` gọi `/api/users/${userId}` cho `AuthContext`. Xác minh độc lập qua `UserApiSecurityIntegrationTest.separatesPrivateProfileFromPublicStoreDetails` (**4/4 pass**). |
| **High-1** (JWT hết hạn khi F5 vẫn nhận `200 OK` và giữ phiên giả) | **`RESOLVED`** | `AuthContext.tsx#L12,L51` gọi `fetchAccountById(userId)` (`GET /api/users/${userId}` — nay thuộc `/api/**.authenticated()`). JWT hết hạn/sai chữ ký bị `JwtAuthenticationFilter` bỏ qua authentication → `SecurityConfig` trả HTTP `401` → `apiClient.ts#L43-L57` (`authFetch`) xóa token (kèm guard so khớp token tránh race condition với phiên đăng nhập mới) và phát `santm:auth-unauthorized` → `AuthContext.tsx#L83-L92` gọi `logout()`. Xác minh độc lập qua `JwtServiceAndFilterTest.rejectJwtAtExpirationBoundary` và `UserApiSecurityIntegrationTest`. |
| **High-2** (Hồi quy validation & kiểm tra trùng SĐT trên `PUT /api/users/{id}`) | **`RESOLVED`** | `UserService.java#L240,L542,L551-L563` dùng chung `validateUpdatedPhone(String phone, Long userId)` cho cả `updateUser` và `updateUserProfile`: chuẩn hóa chuỗi trắng thành `null`, kiểm tra `PHONE_10_DIGITS_PATTERN`, và kiểm tra trùng `existsByPhoneAndIdNot`. Xác minh độc lập qua `UserApiSecurityIntegrationTest.profileUpdateValidatesAndNormalizesPhone` (từ chối `"abc"` và SĐT trùng với `400`, chuẩn hóa `" 0123456789 "` → `"0123456789"`, `"  "` → `null`). |
| **High-3** (Thiếu phân quyền trên `GET /api/products/export` và `category-permissions` / `allowed-categories`) | **`RESOLVED`** | `SecurityConfig.java#L62-L80` bảo vệ `GET /api/products/export` bằng custom `.access(...)` gọi `actorAccessValidator.requireVerifiedHtxOrAdmin(actorId)`: `ADMIN` được xuất theo filter; `HTX` đã xác minh chỉ được xuất khi query param `userId` xuất hiện đúng 1 lần và bằng chính `actorId`; `COSTUMER` / HTX chưa duyệt / sai `userId` / thiếu `userId` nhận `403`. Đã kiểm tra toàn bộ caller FE: `HTXProductListPage.tsx#L225` truyền `userId: user.id`; `AdminProductListPage.tsx` và `ProductStatisticsPage.tsx` (đã xác minh route Admin-only ở `router.tsx#L293-L294`) thuộc luồng Admin. `GET /api/products/import/template` khóa `.hasAnyRole("ADMIN", "HTX")`. `UserController.java#L99-L115` áp dụng `requireSelfOrAdmin` cho cả `/{id}/category-permissions` và `/{id}/allowed-categories`. Xác minh độc lập qua `UserApiSecurityIntegrationTest.categoryPermissionsAndExcelRespectAccountScope`. |
| **Medium-1** (Thiếu integration test qua `SecurityFilterChain` và test JWT hết hạn) | **`RESOLVED`** | Đã bổ sung `UserApiSecurityIntegrationTest` (4 test MockMvc chạy qua `springSecurityFilterChain`), nâng cấp `ProductModerationIntegrationTests` gắn `springSecurityFilterChain` + thêm 4 test bảo mật (tổng 7 test), và bổ sung `JwtServiceAndFilterTest.rejectJwtAtExpirationBoundary` dùng `Clock.fixed` kiểm tra biên `exp <= nowSec` (5/5 pass). |
| **Medium-2** (Các lời gọi `fetch()` trực tiếp ở FE chưa xử lý `401` auto-logout) | **`PARTIALLY RESOLVED`** | **Đã xử lý trong `Locked Scope`:** `apiClient.ts#L43-L57` tạo `authFetch()` dùng chung cho `apiRequest()`, `product.service.ts` (`deleteProduct`, `exportProductsExcel`, `downloadProductTemplateExcel`) và `review.service.ts` (`deleteReview`).<br>**Còn lại ngoài `Locked Scope` (3 vị trí, đã ghi `BUG-R13`):** `category.service.ts#L59` (`deleteCategory`), `chat.service.ts#L185` (`downloadChatAttachment`), `htxAnalytics.service.ts#L139` (`downloadHtxAnalyticsExcel`).<br>**Đánh giá tác động:** Cả 3 vị trí đều đã gắn `Authorization: Bearer` qua `buildAuthHeaders()`, **không có lỗ hổng bảo mật hay bypass xác thực**; chỉ thiếu nhất quán UX tự logout ngay khi gặp 401 ở 3 thao tác phụ này (các lời gọi `apiRequest` liền kề hoặc poll thông báo vẫn sẽ kích hoạt logout). **Không chặn nghiệm thu bảo mật `TASK-001`**, phù hợp chuyển thành technical debt (`BUG-R13`). |
| **Medium-3** (`getHeaderNames`/`getIntHeader`, fallback `adminUserId`, JWT secret mặc định) | **`RESOLVED`** | `JwtAuthenticationFilter.java#L96-L120` đã override `getHeaderNames()` và `getIntHeader(name)`. `UserController.java#L51-L58,L140-L157` đã gỡ toàn bộ `@RequestParam adminUserId` fallback, chỉ dùng `@RequestHeader(AUTH_USER_HEADER) Long actorId`. `JwtService.java#L35` bỏ fallback chuỗi cứng; `application.properties#L12` dùng khóa ngẫu nhiên `${random.uuid}${random.uuid}` khi dev không set env; `application-prod.properties#L7` bắt buộc `${APP_JWT_SECRET}` (fail-fast ở prod); `test/application.properties#L2` tách khóa test riêng. |

---

## 2. Phát hiện mới & Ghi chú kỹ thuật không chặn (Low / Non-blocking)

Không phát hiện lỗi hồi quy `Critical` hoặc `High` nào phát sinh từ commit `0d886b3`. Ghi nhận 2 điểm nhỏ mức `Low` (không chặn nghiệm thu):

1. **[Low — UX/Fail-fast] `POST /api/products/import` trả HTTP `200 OK` kèm danh sách lỗi theo dòng thay vì `403` sớm nếu sai quyền:**
   - **File & dòng:** `task/src/main/java/com/example/task/products/controller/ProductController.java#L194-L200`, `task/src/main/java/com/example/task/products/service/ProductExcelService.java#L156-L266`.
   - **Chi tiết:** `ProductController` truyền `actingUserId` xác thực từ JWT vào `importProducts`. Khi `COSTUMER` hoặc `HTX` khác gian hàng gọi endpoint này, `ProductService.createProductForExcel` chặn tạo từng dòng bằng `SecurityException` (0 sản phẩm được tạo, 0 thông báo được gửi), nhưng vòng lặp bắt `Exception` theo dòng nên trả HTTP `200` với `failedCount = totalRows` thay vì fail-fast `403` trước khi parse file `.xlsx`. Có thể tối ưu thêm ở vòng dọn kỹ thuật sau (không gây rò rỉ/ghi dữ liệu).
2. **[Low — UX] Không xóa được SĐT đã có nếu FE gửi `phone: null` thay vì `""`:**
   - **File & dòng:** `task/src/main/java/com/example/task/users/service/UserService.java#L541`, `HTX-FE/src/features/profile/services/profile.service.ts#L33`, `adminUser.service.ts#L40`, `cooperative.service.ts#L199`.
   - **Chi tiết:** `UserService.updateUserProfile` chuẩn hóa `""` / `"  "` thành `null`, nhưng bỏ qua nếu `request.getPhone() == null`, trong khi các service FE gửi `payload.phone.trim() || null`. Nếu người dùng xóa trống ô SĐT trên form hiện tại, SĐT cũ không bị xóa. Đây là sắc thái UX có sẵn từ trước, không phải lỗi bảo mật hay regression của vòng 2.

---

## 3. Test Evidence độc lập của Reviewer (Vòng 2)

Phân biệt rõ **kết quả Reviewer tự chạy kiểm chứng trên `0d886b3`** so với **kết quả Developer báo cáo**:

| Hạng mục | Nguồn kiểm chứng | Lệnh / Phạm vi thực tế | Kết quả |
|---|---|---|---|
| **Xác minh Git Revision & Working Tree** | **Reviewer tự chạy** | `git rev-parse HEAD`, `git branch --show-current`, `git status --short` | `HEAD = 0d886b34defa02bbe580a6ff7158399c9afa420a` trên `feat/task-001-spring-security-jwt`; working tree không sửa code/test/config/4 file tổng hợp. |
| **FE Typecheck** | **Reviewer tự chạy** | `cd HTX-FE; npm run typecheck` | **PASS** (`EXIT=0`, 0 lỗi). |
| **FE Lint** | **Reviewer tự chạy** | `cd HTX-FE; npm run lint` | **PASS** (`EXIT=0`, 0 errors; 5 warnings Fast Refresh có sẵn ở 3 file ngoài phạm vi `TASK-001`). |
| **BE Security & Integration Tests (5 suites trọng tâm)** | **Reviewer tự chạy** | `cd task; .\mvnw.cmd test "-Dtest=JwtServiceAndFilterTest,UserControllerSecurityTest,UserApiSecurityIntegrationTest,ProductModerationIntegrationTests,ProductMediaAndRichTextTests" "-DargLine=-javaagent:...\byte-buddy-agent-1.17.8.jar"` | **PASS — 33/33 tests pass** (0 failures, 0 errors, 0 skipped): `JwtServiceAndFilterTest` (5/5), `UserControllerSecurityTest` (7/7), `UserApiSecurityIntegrationTest` (4/4), `ProductModerationIntegrationTests` (7/7), `ProductMediaAndRichTextTests` (10/10). |
| **BE toàn bộ 18 suites + FE `npm run build`** | *Developer báo cáo (Reviewer chưa chạy lại các suite không liên quan)* | `test-compile package` (`100/100 pass`), `npm run build` (`pass`, có cảnh báo kích thước bundle). | *Khớp về xu hướng với 5/5 suite trọng tâm Reviewer đã chạy độc lập.* |
| **Runtime API & trình duyệt trên PostgreSQL 18.3 cô lập (dữ liệu tổng hợp)** | *Developer báo cáo (Reviewer không có quyền/môi trường chạy lại)* | Ghi sản phẩm/ảnh/media/đánh giá, xuất Excel giới hạn gian hàng, chi tiết sản phẩm công khai, Customer sửa đánh giá & F5, giữ phiên & redirect khi JWT hết hạn. | *Ghi nhận theo báo cáo Developer — Reviewer đánh dấu chưa tự xác minh độc lập.* |

---

## 4. Các nội dung `Not Verified`

1. **Chưa được kiểm thử E2E/Runtime (cả Developer lẫn Reviewer đều chưa chạy):**
   - Giao diện quản trị **Admin** (duyệt/từ chối HTX, quản lý người dùng, duyệt sản phẩm, thống kê).
   - Giao diện **HTX đang chờ duyệt (`PENDING`)** và biểu mẫu **đăng ký HTX chính thức** (`POST /api/users/register-cooperative`).
   - Tải/xóa đính kèm chat và xóa liên module qua UI; xuất Excel & tải file mẫu trực tiếp từ UI trình duyệt.
   - Nhận thông báo **SSE realtime** (`/api/notifications/stream-token` → `/api/notifications/stream`) trực tiếp trên trình duyệt.
   - Kiểm thử trên **PostgreSQL cục bộ thực tế** (không dùng dữ liệu production, chỉ kiểm tra tương thích schema dev hiện hành so với PostgreSQL cô lập có schema khởi tạo sạch mà Developer dùng).
2. **Chưa được Reviewer xác minh độc lập (chỉ có bằng chứng từ Developer):**
   - 13 suite test BE không thuộc nhóm bảo mật/sản phẩm trực tiếp (Developer báo cáo tổng 100/100 pass), FE `npm run build`, và các ca runtime API/trình duyệt trên PostgreSQL cô lập.

---

## 5. Những vấn đề còn chặn nghiệm thu cuối (`Done` / Merge vào `main`)

1. **Thiếu bằng chứng kiểm thử runtime E2E bắt buộc theo DoD (`Not Verified` ở mục 4.1):** Đây là **rào cản duy nhất** ngăn `TASK-001` chuyển sang `Done` và merge vào `main` (vì mọi lỗ hổng bảo mật `Critical`/`High` và yêu cầu test `SecurityFilterChain` trong mã nguồn đã được giải quyết hoàn chỉnh ở commit `0d886b3`).
2. **Phần còn lại của `Medium-2` (`BUG-R13` — 3 lời gọi `fetch()` ngoài `Locked Scope`):** **Không chặn nghiệm thu bảo mật**, nhưng cần Project Owner xác nhận chuyển thành technical debt sang task riêng / `TASK-009`.

---

## 6. Đề xuất quyết định cho Project Owner (sau khi kết thúc Vòng 2/2)

Vì `DEV_REVIEW` đã hoàn tất tối đa **2/2 vòng** và toàn bộ sửa đổi mã nguồn bảo mật trên `0d886b3` đã đạt kiểm tra độc lập, Reviewer đề xuất Project Owner quyết định theo hướng sau:

1. **Chấp nhận chất lượng mã nguồn & bảo mật của `TASK-001` tại commit `0d886b3`** (không cần mở vòng sửa code mới cho Developer).
2. **Chấp thuận chuyển 3 điểm `Medium-2` còn lại (`BUG-R13`: `category.service.ts`, `chat.service.ts`, `htxAnalytics.service.ts`) và 2 ghi chú mức `Low` ở mục 2 thành technical debt** xử lý sau trong `TASK-009` hoặc task bảo trì nhỏ.
3. **Thực hiện nhanh checklist kiểm thử runtime trực tiếp trên máy phát triển** (Backend + PostgreSQL dev + trình duyệt):
   - Đăng nhập `ADMIN` → vào quản lý user, duyệt HTX, duyệt sản phẩm, xuất Excel.
   - Đăng nhập `HTX` (đã duyệt & `PENDING`) → kiểm tra quyền route, đăng/sửa sản phẩm, xuất Excel gian hàng của mình.
   - Đăng nhập `COSTUMER` → kiểm tra giỏ hàng/đặt hàng/đánh giá, F5 giữ phiên, đăng xuất & trang công khai khi chưa đăng nhập.
   - Kiểm tra kết nối SSE realtime nhận thông báo trực tiếp trên trình duyệt.
4. **Sau khi checklist runtime trên đạt:** Project Owner phê duyệt cập nhật `TASK-001` (và `TASK-002`) sang `Done` và phê duyệt **merge nhánh `feat/task-001-spring-security-jwt` vào `main`** (không merge/push khi chưa có quyết định của Project Owner).
