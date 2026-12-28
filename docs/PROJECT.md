# TỔNG QUAN DỰ ÁN — SÀN TMĐT HỢP TÁC XÃ (HTX E-COMMERCE)

> **Cập nhật lần cuối:** 2026-12-14  
> **Tài liệu liên quan:** [../AGENTS.md](../AGENTS.md) | [ARCHITECTURE.md](./ARCHITECTURE.md) | [TASKS.md](./TASKS.md) | [PROGRESS.md](./PROGRESS.md) | [BUGS.md](./BUGS.md) | [CHANGELOG.md](./CHANGELOG.md) | [AI_ROLES.md](./AI_ROLES.md) | [FRONTEND_GUIDELINES.md](./FRONTEND_GUIDELINES.md) | [cẩm nang code BE.md](./cẩm%20nang%20code%20BE.md)

---

## 1. Tên, mục tiêu và phạm vi dự án

- **Tên dự án:** Sàn Thương mại Điện tử Hợp tác xã Việt Nam (**HTX / SANTM E-Commerce Platform**).
- **Mục tiêu:** Xây dựng nền tảng thương mại điện tử kết nối trực tiếp các **Hợp tác xã (HTX)** sản xuất/cung ứng nông sản & đặc sản vùng miền với **Khách hàng (Customer)**, dưới sự kiểm duyệt, quản trị và giám sát tập trung của **Quản trị viên (Admin)**.
- **Phạm vi thực tế hiện tại (theo source code):**
  - Toàn bộ hệ thống **Full-stack** gồm Backend REST API + SSE Realtime (`task/`) kết nối PostgreSQL và Frontend SPA (`HTX-FE/`).
  - Bao phủ vòng đời thương mại điện tử hoàn chỉnh: Đăng ký & phê duyệt HTX theo danh mục kinh doanh → Quản lý & kiểm duyệt sản phẩm (kèm Rich Text, thư viện ảnh, mã sản phẩm tự sinh, nhập/xuất Excel) → Duyệt/tìm kiếm sản phẩm & gian hàng → Giỏ hàng & đặt hàng COD → Xác nhận giao nhận & thu tiền COD hai phía (không dùng OTP giao nhận) → Chat realtime & Thông báo SSE → Khiếu nại/tranh chấp đơn hàng → Đánh giá sản phẩm → Dashboard thống kê & phân tích kinh doanh (HTX & Admin, xuất báo cáo Excel 6 sheet).
  - **Ngoài phạm vi hiện tại (chưa triển khai):** Cổng thanh toán trực tuyến (VNPay/MoMo/Chuyển khoản tự động — hiện chỉ hỗ trợ `PaymentMethod.COD`), tính phí vận chuyển tích hợp hãng vận chuyển (đã loại bỏ `shipping_fee` khỏi `orders` tại migration `V6`), chức năng Quên/Đặt lại mật khẩu qua Email, và phân quyền động chi tiết theo Role/Permission Group trên Database.

---

## 2. Đối tượng người dùng

Hệ thống sử dụng enum `Roles` trong Backend (`ADMIN`, `HTX`, `COSTUMER` — lưu ý giữ nguyên chính tả `COSTUMER` để tương thích dữ liệu hiện hành):

| Vai trò | Mã hệ thống | Khu vực giao diện | Mô tả quyền hạn & nghiệp vụ chính |
|---|---|---|---|
| **Khách truy cập (Guest)** | *(chưa đăng nhập)* | `UserLayout` | Xem trang chủ, duyệt/tìm kiếm sản phẩm, xem chi tiết sản phẩm, xem danh sách/chi tiết gian hàng HTX, gửi yêu cầu liên hệ (có rate-limit). |
| **Khách hàng (Customer)** | `COSTUMER` | `UserLayout` | Toàn bộ quyền Guest + Quản lý hồ sơ/đổi mật khẩu, quản lý sổ địa chỉ, giỏ hàng, đặt hàng COD, theo dõi & xác nhận trực tiếp đã nhận hàng & thanh toán COD, mở tranh chấp đơn hàng, nhắn tin với HTX, viết/sửa/xóa đánh giá sản phẩm, nhận thông báo realtime. |
| **HTX chờ duyệt** | `HTX` (`PENDING`, `isVerified=false`) | `UserLayout` | Đăng nhập và sử dụng quyền tương đương Customer, theo dõi trạng thái hồ sơ đăng ký HTX tại `/profile/cooperative-status`; **bị chặn** truy cập `HTXLayout` và các API bán hàng. |
| **Hợp tác xã (HTX đã xác thực)** | `HTX` (`ACTIVE`, `isVerified=true`) | `HTXLayout` | Quản lý gian hàng, đăng/sửa/xóa/nhập-xuất Excel sản phẩm (chỉ trong danh mục được Admin phê duyệt), đề xuất thêm danh mục kinh doanh, xử lý đơn hàng (`PENDING → CONFIRMED → PREPARING → SHIPPING → DELIVERED`), báo cáo giao hàng & thu tiền COD, nhắc khách xác nhận qua chat, trả lời yêu cầu liên hệ, xem Dashboard thống kê kinh doanh & xuất Excel. |
| **Quản trị viên (Admin)** | `ADMIN` | `AdminLayout` | Quản trị người dùng (Admin/Customer/HTX), phê duyệt/từ chối hồ sơ HTX & phân quyền danh mục kinh doanh (kèm phê duyệt đề xuất danh mục mới), CRUD cây danh mục, kiểm duyệt sản phẩm (duyệt/từ chối), tạo/sửa sản phẩm cho HTX (tuân thủ danh mục HTX đã đăng ký), giám sát đơn hàng & xử lý tranh chấp, kiểm duyệt đánh giá, xem Dashboard thống kê kinh doanh toàn sàn + Top 10 HTX bán chạy nhất. |

---

## 3. Các chức năng chính

### 3.1. Quản lý tài khoản & đăng ký HTX
- Đăng ký Customer (`POST /api/users`) và đăng ký HTX kèm hồ sơ pháp nhân + danh mục kinh doanh đăng ký/đề xuất (`POST /api/users/register-cooperative`).
- Đăng nhập bằng BCrypt (`POST /api/users/login`), cập nhật hồ sơ cá nhân, đổi mật khẩu.
- Quy trình Admin xét duyệt HTX (duyệt toàn bộ hoặc một phần danh mục, từ chối kèm lý do, khóa/mở khóa tài khoản).

### 3.2. Danh mục & phân quyền danh mục kinh doanh
- Cây danh mục đa cấp (`parent_id`), tìm kiếm chuẩn hóa tiếng Việt (`CategoryNameNormalizer`).
- Cơ chế kiểm soát danh mục HTX được phép kinh doanh (`user_category_permissions`) và đề xuất danh mục mới (`category_proposals`), hỗ trợ xin bổ sung danh mục theo batch (`request_batch_id`).

### 3.3. Sản phẩm, kiểm duyệt, media & Excel
- Tự động sinh mã sản phẩm duy nhất toàn hệ thống theo công thức `{HTX_PREFIX}-{CATEGORY_PREFIX}-{6_CHỮ_SỐ_NGẪU_NHIÊN}` (`ProductCodeGeneratorService`), bất biến khi chỉnh sửa, lưu vết vào `issued_product_codes` để không tái sử dụng mã đã xóa.
- Thư viện nhiều ảnh sản phẩm (`product_images`), upload tạm có dọn dẹp tự động (`temp_uploaded_files`), mô tả Rich Text (TipTap ở FE + Jsoup sanitize ở BE).
- Luồng kiểm duyệt sản phẩm (`PENDING`, `APPROVED`, `REJECTED`, `LEGACY_APPROVED`): phân biệt thay đổi chỉ giá/tồn kho (giữ nguyên trạng thái duyệt) với thay đổi nội dung (`ProductContentChangeDetector`).
- Nhập/xuất Excel sản phẩm (`.xlsx`): không cần cột mã sản phẩm, nhập Excel dùng chung luồng tự sinh mã và kiểm tra quyền danh mục như tạo trực tiếp.

### 3.4. Mua sắm, đơn hàng COD & đối chiếu giao dịch hai phía
- Sổ địa chỉ giao hàng, giỏ hàng lưu DB (`carts`, `cart_items`), preview checkout và tách đơn theo từng HTX.
- Luồng trạng thái đơn hàng: `PENDING → CONFIRMED → PREPARING → SHIPPING → DELIVERED → COMPLETED` (kèm `CANCELLED`, `REJECTED`, `DISPUTED`).
- **Xác nhận giao dịch trực tiếp hai phía (đã loại bỏ hoàn toàn OTP giao nhận):**
  1. HTX xác nhận giao hàng và báo cáo số tiền COD thực thu (`PATCH /api/htx/orders/{id}/delivered`).
  2. Customer xác nhận trực tiếp đã nhận hàng và thanh toán đầy đủ (`POST /api/orders/me/{id}/confirm-transaction`).
  3. Hệ thống tự động đối chiếu (`OrderReconciliationService.evaluateOrderCompletion`) để chuyển `COMPLETED` + `PAID` hoặc `DISPUTED` nếu có mâu thuẫn số tiền/trạng thái.
- Hệ thống khiếu nại & tranh chấp (`order_disputes`, `order_dispute_evidence`) do Admin tiếp nhận, xem lịch sử chat liên quan và phán quyết.

### 3.5. Giao tiếp & Thông báo Realtime
- Chat 1-1 giữa Customer và HTX (`conversations`, `messages`, `message_attachments`), hỗ trợ đính kèm sản phẩm/đơn hàng, gửi lời nhắc xác nhận giao dịch (có rate-limit chống spam).
- Yêu cầu liên hệ mua hàng/tư vấn (`contact_requests`).
- Thông báo lưu DB (`notifications`) kết hợp đẩy thời gian thực qua **Server-Sent Events (SSE)** sau khi transaction DB commit (`@TransactionalEventListener(AFTER_COMMIT)`), có token HMAC-SHA256 cho stream SSE.

### 3.6. Đánh giá & Thống kê phân tích kinh doanh
- Đánh giá sản phẩm kèm phản hồi cha/con (`reviews`), tổng hợp điểm rating, kiểm duyệt trạng thái đánh giá.
- **Dashboard Thống kê kinh doanh nâng cao** dùng chung kiến trúc cho cả HTX (`/htx/sales-statistics`) và Admin (`/admin/sales-statistics`):
  - Quy tắc ghi nhận doanh thu chặt chẽ: chỉ tính đơn `COMPLETED` + `PAID` đã đối chiếu hợp lệ, dùng snapshot giá/danh mục/đơn vị tính tại thời điểm mua (`order_items`).
  - 6 KPI tổng quan, biểu đồ biến động doanh thu theo thời gian (so sánh kỳ trước), cơ cấu doanh thu theo danh mục (Donut), sản lượng bán tách riêng theo từng đơn vị tính (không cộng gộp khác đơn vị), Top sản phẩm (doanh thu/sản lượng/tăng trưởng/bán chậm), **Top 10 HTX bán chạy nhất** (riêng Admin), bảng chi tiết danh mục & sản phẩm (kèm Drawer phân tích), phân bố trạng thái đơn hàng, phân tích khách hàng (mới/quay lại), điểm nổi bật kinh doanh, xuất Excel 6 sheet.

---

## 4. Công nghệ sử dụng

### 4.1. Backend (`task/`)
| Thành phần | Công nghệ / Phiên bản | Ghi chú |
|---|---|---|
| Ngôn ngữ | **Java 25** | Cấu hình `<java.version>25</java.version>` trong `pom.xml` |
| Framework | **Spring Boot 4.2.0** | `spring-boot-starter-web`, `spring-boot-starter-data-jpa` |
| Build tool | **Maven** (Maven Wrapper `mvnw` / `mvnw.cmd`) | Apache Maven 3.9.11 |
| Cơ sở dữ liệu | **PostgreSQL** (`org.postgresql:postgresql`) | Local DB: `localhost:5432/HTX` |
| CSDL Test | **H2 in-memory** (`com.h2database:h2`) | `jdbc:h2:mem:tasktest`, `ddl-auto=create-drop` |
| Mã hóa mật khẩu | `spring-security-crypto` (`BCryptPasswordEncoder`) | **Chưa tích hợp** `spring-boot-starter-security` / JWT |
| Excel | **Apache POI (`poi-ooxml` 5.4.0)** | Xuất/nhập sản phẩm & xuất báo cáo thống kê 6 sheet |
| HTML Sanitizer | **Jsoup 1.18.3** | Làm sạch mô tả Rich Text chống XSS |
| Realtime | **Spring MVC `SseEmitter`** | SSE kèm HMAC-SHA256 stream token (`RealtimeTokenService`) |
| Boilerplate | **Lombok** | Annotation processing (`<proc>full</proc>`) |

### 4.2. Frontend (`HTX-FE/`)
| Thành phần | Công nghệ / Phiên bản | Ghi chú |
|---|---|---|
| Core | **React 19.1.0**, **TypeScript ~5.8.3**, **Vite 6.3.5** | Package name: `santm-frontend` |
| Styling & UI | **Tailwind CSS 4.1.7** (`@tailwindcss/vite`), **shadcn/ui** primitives, **lucide-react 0.511.0**, `class-variance-authority`, `clsx`, `tailwind-merge` | Màu xanh lá thương hiệu HTX |
| Routing | **React Router DOM 7.6.0** | `createBrowserRouter` với `AuthGuard` & `PermissionGuard` |
| Forms & Validation | **React Hook Form 7.56.4**, **Zod 3.25.0**, `@hookform/resolvers 5.0.1` | Schema-driven validation |
| Data Table & Charts | **TanStack Table 8.21.3**, **Recharts 2.15.3** | Bảng dữ liệu & biểu đồ dashboard |
| Rich Text & XSS | **TipTap 3.35.1** (StarterKit, Table, Link, Color, Highlight...), **DOMPurify 3.5.1** | Soạn thảo & hiển thị mô tả sản phẩm an toàn |
| Lint | **ESLint 9.27.0**, `typescript-eslint 8.32.1`, `eslint-plugin-react-hooks` | Chưa có framework unit/E2E test (Vitest/Playwright) |

---

## 5. Cấu trúc thư mục

```text
HTX/
├── AGENTS.md                            # Quy tắc tiếp nhận & phối hợp AI tại thư mục gốc
├── .clinerules/                         # Quy tắc tương thích Cline (workflow, BE, FE)
├── docs/                                # Hệ thống tài liệu chuẩn hóa & đặc tả API
│   ├── PROJECT.md                       # Tổng quan dự án (file này)
│   ├── ARCHITECTURE.md                  # Kiến trúc hệ thống, DB, API, bảo mật
│   ├── TASKS.md                         # Quản lý, khóa phạm vi & phân công nhiệm vụ
│   ├── PROGRESS.md                      # Ma trận xác minh tiến độ & bàn giao
│   ├── BUGS.md                          # Theo dõi lỗi (Confirmed/Suspected) & rủi ro kỹ thuật
│   ├── CHANGELOG.md                     # Lịch sử thay đổi có căn cứ
│   ├── AI_ROLES.md                      # Vai trò AI, 17 quy tắc, DoD, Git/Review & mẫu bàn giao
│   ├── FRONTEND_GUIDELINES.md           # Cẩm nang quy chuẩn lập trình Frontend (React/TS/Tailwind)
│   ├── cẩm nang code BE.md              # Cẩm nang quy chuẩn lập trình Backend (Java/Spring Boot)
│   ├── htx-registration-categories-api.md
│   ├── product-moderation-api.md
│   ├── product-rich-text-api.md
│   └── ảnh giao diện/                   # 15 ảnh chụp màn hình tham chiếu
├── task/                                # Backend Spring Boot (Java 25, Maven)
│   ├── pom.xml
│   ├── mvnw / mvnw.cmd
│   ├── user_authentication_specification.md
│   ├── uploads/                         # Thư mục lưu file media tải lên (local)
│   └── src/
│       ├── main/java/com/example/task/
│       │   ├── address/                 # Sổ địa chỉ giao hàng
│       │   ├── cart/                    # Giỏ hàng
│       │   ├── categories/              # Cây danh mục & tìm kiếm chuẩn hóa
│       │   ├── categorypermissions/     # Quyền danh mục HTX & đề xuất danh mục mới
│       │   ├── chat/                    # Chat 1-1, đính kèm, nhắc xác nhận
│       │   ├── config/                  # CORS, Static uploads, PasswordEncoder, Migration runner
│       │   ├── contact/                 # Yêu cầu liên hệ HTX
│       │   ├── enums/                   # Các enum dùng chung
│       │   ├── exception/               # GlobalExceptionHandler & custom exceptions
│       │   ├── media/                   # Upload ảnh, temp cleanup, Jsoup sanitizer
│       │   ├── notifications/           # Thông báo DB & SSE realtime publisher
│       │   ├── order/                   # Checkout, đơn hàng, đối chiếu COD, tranh chấp
│       │   ├── products/                # Sản phẩm, kiểm duyệt, ảnh, mã tự sinh, Excel
│       │   ├── reviews/                 # Đánh giá & xếp hạng sản phẩm
│       │   ├── statistics/              # Phân tích kinh doanh HTX/Admin & xuất Excel 6 sheet
│       │   └── users/                   # Tài khoản, duyệt HTX, ActorAccessValidator
│       ├── main/resources/
│       │   ├── application.properties
│       │   └── db/migration/            # SQL scripts thủ công: V2, V5, V6, V7, V8, V9, V10
│       └── test/                        # 16 file JUnit 5 (Unit + SpringBootTest Integration)
├── HTX-FE/                              # Frontend React 19 + TypeScript + Vite
│   ├── package.json
│   ├── vite.config.ts                   # Proxy /api và /uploads -> http://localhost:8080
│   ├── AGENTS.md                        # Quy ước FE (đã đồng bộ với Backend thực tế)
│   ├── README.md
│   └── src/
│       ├── app/                         # App, router, providers, AuthGuard, PermissionGuard
│       ├── components/                  # ui/ (shadcn), common/, shared/
│       ├── constants/                   # routes.ts, permissions.ts
│       ├── features/                    # 18 module nghiệp vụ (auth, products, commerce, chat, statistics...)
│       ├── layouts/                     # UserLayout, AuthLayout, HTXLayout, AdminLayout
│       ├── lib/                         # apiClient.ts, utils.ts
│       ├── mocks/                       # Code mock tồn dư từ giai đoạn demo (không còn được import)
│       ├── styles/                      # globals.css, marketplace-theme.css
│       ├── types/                       # common.types.ts
│       └── utils/                       # format, validation, mediaUrl, categoryTree...
└── stitch_htx_e_commerce_platform_ui_ux/ # Tài nguyên thiết kế UI/UX tham khảo
```

---

## 6. Hướng dẫn cài đặt và chạy dự án

### Yêu cầu môi trường
- **Java JDK 25** (tương thích `<java.version>25</java.version>`).
- **PostgreSQL 17/18** đang chạy tại `localhost:5432`, đã tạo database tên `HTX`.
- **Node.js >= 20** và **npm**.

### Bước 1: Chuẩn bị Cơ sở dữ liệu PostgreSQL
1. Tạo database `HTX` trong PostgreSQL.
2. Kiểm tra cấu hình kết nối trong `task/src/main/resources/application.properties` (khuyến nghị chuyển mật khẩu sang biến môi trường khi triển khai thật — xem [BUGS.md](./BUGS.md)).
3. **Lưu ý về migration:** Dự án hiện chưa tích hợp Flyway/Liquibase; Hibernate đang dùng `spring.jpa.hibernate.ddl-auto=update`. Các script SQL trong `task/src/main/resources/db/migration/` (`V2` → `V10`) cần được áp dụng thủ công theo thứ tự khi nâng cấp DB có sẵn dữ liệu.

### Bước 2: Chạy Backend (`task/`)
```powershell
cd c:\Users\Admin\Documents\HTX\task

# Biên dịch & chạy server (mặc định cổng 8080)
.\mvnw.cmd spring-boot:run

# Chạy kiểm thử đơn vị (trên JDK 25 khuyến nghị truyền byte-buddy-agent để tránh treo Mockito self-attach)
.\mvnw.cmd test "-DargLine=-javaagent:$env:USERPROFILE\.m2\repository\net\bytebuddy\byte-buddy-agent\1.17.8\byte-buddy-agent-1.17.8.jar"
```

### Bước 3: Chạy Frontend (`HTX-FE/`)
```powershell
cd c:\Users\Admin\Documents\HTX\HTX-FE

# Cài đặt dependencies
npm install

# Chạy môi trường dev (mặc định http://localhost:5173, proxy /api & /uploads -> http://localhost:8080)
npm run dev

# Kiểm tra TypeScript, ESLint và build production
npm run typecheck
npm run lint
npm run build
```

---

## 7. Trạng thái hiện tại

- **Mức độ sẵn sàng:** Đã triển khai (`Implemented`) đầy đủ các luồng thương mại cốt lõi End-to-End giữa FE–BE–PostgreSQL, tuy nhiên **chưa đạt `Production Ready`** do còn các lỗi bảo mật `Critical` và thiếu hạ tầng kiểm soát phiên bản/migration/kiểm thử tự động đầy đủ (xem ma trận xác minh chi tiết theo từng module tại [PROGRESS.md](./PROGRESS.md)).
- **Các luồng cốt lõi đã triển khai:** Đăng ký/duyệt HTX, quản lý/kiểm duyệt sản phẩm + mã sản phẩm tự sinh + nhập/xuất Excel không cần SKU, giỏ hàng & checkout COD, xác nhận giao nhận COD 2 phía (không OTP), tranh chấp đơn hàng, chat realtime, thông báo SSE, đánh giá sản phẩm, Dashboard thống kê kinh doanh HTX & Admin (kèm Top 10 HTX & xuất Excel 6 sheet).
- **Rủi ro lớn nhất hiện tại:**
  1. Xác thực API đang tin cậy header `X-Auth-User-Id` chưa ký mật mã và `UserController` trả trực tiếp entity `User` chứa hash mật khẩu (`password`) cũng như thiếu kiểm tra quyền trên nhiều endpoint quản trị user ([BUG-001](./BUGS.md#bug-001), [BUG-002](./BUGS.md#bug-002), [BUG-003](./BUGS.md#bug-003)).
  2. Thông tin kết nối DB đang lưu dạng plaintext trong `application.properties` ([BUG-004](./BUGS.md#bug-004)) và chưa có Git commit lịch sử ([BUG-005](./BUGS.md#bug-005)).
  3. Chưa có Flyway/Liquibase tự động chạy migration; vẫn dùng `ddl-auto=update` ([BUG-006](./BUGS.md#bug-006)).

---

## 8. Định hướng phát triển tiếp theo (Đồng bộ theo [TASKS.md](./TASKS.md))

1. **Bước 1 — Bảo vệ thông tin nhạy cảm (`TASK-003`):** Đưa thông tin cấu hình DB, `app.realtime.secret` và CORS ra biến môi trường kèm `.env.example`, tắt `show-sql` ở production.
2. **Bước 2 — Khởi tạo Git Baseline (`TASK-004`, cần phê duyệt Project Owner):** Khởi tạo repository chuẩn với `.gitignore` sạch sau khi xong `TASK-003`.
3. **Bước 3 — Kiểm thử Baseline (`TASK-011`):** Chạy trọn bộ 16 file test Backend (kèm Integration Tests) + FE typecheck/lint/build và xác minh `V8` trên DB local.
4. **Bước 4 — Xử lý lỗi Critical bảo mật (`TASK-002` → `TASK-001`, tuần tự):** Tách `UserResponse` DTO (vá lộ `password`), khóa phân quyền `/api/users/**`, sau đó chuyển xác thực sang Spring Security + JWT.
5. **Bước 5 — Chuẩn hóa Flyway Migration an toàn (`TASK-005`):** Backup DB → kiểm tra schema & migration đã áp dụng → thử nghiệm trên DB clone → thiết kế rollback → áp dụng Flyway + `ddl-auto=validate`.
6. **Bước 6 — Kiểm thử hồi quy toàn hệ thống (`TASK-009`):** Full regression BE + thiết lập kiểm thử tự động Frontend.
7. **Bước 7 — Hoàn thiện tính năng & tối ưu (`TASK-006`, `TASK-007`, `TASK-008`, `TASK-010`):** Chuyển thống kê sản phẩm/gian hàng Admin lên server-side, xây dựng Quên/Đặt lại mật khẩu, chốt phạm vi RBAC và dọn dead code tồn dư.
