# API Contract & Quy tắc Nghiệp vụ – Kiểm duyệt Sản phẩm trước khi Công khai

Tài liệu mô tả cấu trúc Database Migration (`V5__product_moderation_approval.sql`), REST API kiểm duyệt sản phẩm, chính sách hiển thị công khai và thông báo Real-time giữa Admin & HTX.

---

## 1. Cấu trúc Database (`public.products`)

Tách biệt hoàn toàn **trạng thái hiển thị (`status`)** với **trạng thái kiểm duyệt (`approval_status`)**:

| Cột | Kiểu dữ liệu | Ràng buộc / Mặc định | Ý nghĩa |
|---|---|---|---|
| `approval_status` | `VARCHAR(20)` | `NOT NULL DEFAULT 'NOT_SUBMITTED'`, `CHECK IN ('NOT_SUBMITTED','PENDING','APPROVED','REJECTED','LEGACY_APPROVED')` | Trạng thái kiểm duyệt sản phẩm |
| `submitted_at` | `TIMESTAMPTZ` | `NULL` | Thời điểm gửi duyệt gần nhất |
| `reviewed_by` | `BIGINT` | `NULL`, `FK -> public.users(id) ON DELETE SET NULL` | ID Admin xử lý kiểm duyệt |
| `reviewed_at` | `TIMESTAMPTZ` | `NULL` | Thời điểm Admin phê duyệt / từ chối |
| `rejection_reason` | `TEXT` | `NULL` | Lý do từ chối bắt buộc khi `REJECTED` |
| `review_revision` | `BIGINT` | `NOT NULL DEFAULT 1`, `CHECK >= 1` | Phiên bản nội dung đang kiểm duyệt (chống duyệt nhầm bản cũ) |

### Chính sách chuyển tiếp dữ liệu cũ
- Sản phẩm cũ đang `status = 'ACTIVE'` và chưa có lịch sử kiểm duyệt -> `approval_status = 'LEGACY_APPROVED'` (`reviewed_by = NULL`, `reviewed_at = NULL`).
- Sản phẩm cũ đang `status = 'INACTIVE'` và chưa có lịch sử kiểm duyệt -> giữ `approval_status = 'NOT_SUBMITTED'` và `status = 'INACTIVE'`.

---

## 2. Quy tắc Hiển thị Công khai (`ProductVisibilityPolicy`)

Một sản phẩm chỉ xuất hiện trên website người dùng (`GET /api/products`, `GET /api/products/{id}` đối với Customer, và được phép đánh giá tại `POST /api/reviews`) khi đồng thời thỏa:
1. `products.status = 'ACTIVE'`
2. `products.approval_status IN ('APPROVED', 'LEGACY_APPROVED')`
3. Chủ sở hữu là `ADMIN` đang `ACTIVE` hoặc `HTX` đang `ACTIVE` & `is_verified = true`
4. HTX vẫn còn quyền kinh doanh hợp lệ đối với danh mục sản phẩm (`CategoryPermissionService.canUseCategory`).

---

## 3. Phân loại Thay đổi khi HTX Chỉnh sửa (`ProductContentChangeDetector`)

- **Bắt buộc kiểm duyệt lại** (`APPROVED`/`LEGACY_APPROVED` -> `PENDING`, tăng `review_revision`, gửi thông báo Admin; `PENDING` -> giữ `PENDING`, tăng `review_revision`):
  - `name`, `sku`, `brand`, `categoryId`, `description` (HTML chuẩn hóa), `imageUrl` đại diện, danh sách & thứ tự `GALLERY` images, ảnh trong `DESCRIPTION`.
- **Áp dụng ngay, không cần kiểm duyệt lại**:
  - `price`, `quantity`, `minOrderQuantity`, `maxOrderQuantity`, `status` (`ACTIVE`/`INACTIVE`).

---

## 4. Danh sách API Endpoint

| Method | Endpoint | Header / Auth | Mô tả |
|---|---|---|---|
| `GET` | `/api/products` | Public | Danh sách sản phẩm công khai (lọc `ProductVisibilityPolicy` **trước khi phân trang**, whitelist `sortBy`) |
| `GET` | `/api/products/{id}` | Bearer JWT tùy chọn | Chi tiết sản phẩm công khai; trả `404` nếu SP chưa công khai và người xem không phải Admin hoặc HTX chủ sở hữu |
| `GET` | `/api/products/manage` | Bearer JWT (`ADMIN` / `HTX`) | Danh sách quản lý & kiểm duyệt có phân trang, bộ lọc `keyword`, `categoryId`, `userId`, `status`, `approvalStatus`, `submittedFrom`, `submittedTo`, và `counts` theo trạng thái duyệt |
| `GET` | `/api/products/moderation/pending-count` | Bearer JWT (`ADMIN` / `HTX`) | Số sản phẩm đang `PENDING` (toàn sàn với Admin, gian hàng với HTX) cho badge Sidebar |
| `GET` | `/api/products/{id}/moderation` | Bearer JWT (`ADMIN` / HTX chủ sở hữu) | Chi tiết kiểm duyệt đầy đủ gồm Gallery, Rich Text, thông tin HTX, `categoryPermitted`, `reviewRevision`, `reviewedByName`, `rejectionReason`, `publiclyVisible` |
| `POST` | `/api/products/{id}/approve` | Bearer JWT (`ADMIN`) | Body: `{ "reviewRevision": 2 }`. Phê duyệt sản phẩm với khóa pessimistic; trả `409 Conflict` nếu `reviewRevision` đã thay đổi hoặc SP đã xử lý. Không tự đổi `INACTIVE` sang `ACTIVE`. |
| `POST` | `/api/products/{id}/reject` | Bearer JWT (`ADMIN`) | Body: `{ "reviewRevision": 2, "reason": "..." }`. Từ chối sản phẩm (bắt buộc `reason` không rỗng); giữ nguyên SP/ảnh/review. |
| `POST` | `/api/products/{id}/resubmit` | Bearer JWT (HTX chủ sở hữu) | Gửi duyệt lại sản phẩm `REJECTED`/`NOT_SUBMITTED` (tăng `reviewRevision`, chuyển về `PENDING`). |
| `POST` | `/api/products/import` | Bearer JWT | Nhập Excel: SP mới vào `PENDING`, cập nhật SKU của chính HTX tuân thủ phân loại đổi giá / đổi nội dung, gửi **1 thông báo tổng hợp duy nhất** cho Admin. |

---

## 5. Thông báo Real-time (SSE)

Tái sử dụng kết nối SSE `/api/notifications/stream`:
- Các `NotificationType` bổ sung: `PRODUCT_SUBMITTED`, `PRODUCT_RESUBMITTED`, `PRODUCT_APPROVED`, `PRODUCT_REJECTED` (`referenceType = PRODUCT`).
- Sự kiện SSE đồng bộ dữ liệu: `products_moderation_updated` (chỉ phát `AFTER_COMMIT`), mang `pendingProductCount`, `changedProductId`, `reason`.
