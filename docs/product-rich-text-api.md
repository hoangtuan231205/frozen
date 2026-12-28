# API Contract – Quản lý Nhiều Hình ảnh & Rich Text Description Sản phẩm

Tài liệu đặc tả API Backend (Spring Boot) dành cho Frontend tích hợp chức năng:
- Upload ảnh tạm trước khi tạo/sửa sản phẩm (`GALLERY` & `DESCRIPTION`).
- Tạo và chỉnh sửa sản phẩm với nhiều ảnh Gallery và nội dung Rich Text HTML đã được làm sạch (Sanitized).
- Quản lý ảnh đại diện (Primary), sắp xếp thứ tự ảnh Gallery và xóa ảnh sản phẩm.

> **Base URL**: Theo cấu hình Backend hiện tại (mặc định `http://localhost:8080`).  
> **Truy xuất file ảnh đã upload**: `GET /uploads/products/{yyyy}/{MM}/{uuid}.{ext}` (không hard-code domain/localhost vào database).

Các thao tác ghi yêu cầu `Authorization: Bearer <JWT>`. Backend lấy danh tính người thực hiện từ JWT đã xác minh.

---

## 1. Upload ảnh tạm trước khi tạo/sửa sản phẩm

### 1.1. Upload một hoặc nhiều ảnh

- **Method & Endpoint**: `POST /api/media/upload`
- **Content-Type**: `multipart/form-data`
- **Form Fields**:
  - `files` *(required, file[])*: Một hoặc nhiều file ảnh (`jpg`, `jpeg`, `png`, `webp`, `gif`, tối đa `5MB`/file; kiểm tra cả phần mở rộng và magic bytes thực tế).
  - `imageType` *(optional, default `GALLERY`)*: `GALLERY` hoặc `DESCRIPTION`.
- Ảnh sản phẩm yêu cầu Admin hoặc HTX đã xác minh. Ảnh gửi kèm đánh giá dùng `imageType=REVIEW` với tài khoản hợp lệ.

**Response `200 OK`:**
```json
[
  {
    "token": "9e8c3f6f7f9a4b7391c0f8a1e7d54321",
    "imageUrl": "/uploads/products/2026/12/a1b2c3d4-e5f6-7890-abcd-1234567890ab.jpg",
    "fileName": "a1b2c3d4-e5f6-7890-abcd-1234567890ab.jpg",
    "contentType": "image/jpeg",
    "fileSize": 248120,
    "imageType": "GALLERY",
    "expiresAt": "2026-12-04T09:30:00"
  }
]
```

### 1.2. Upload 1 ảnh (tiện lợi cho Rich Text Editor)

- **Method & Endpoint**: `POST /api/media/upload-single`
- **Content-Type**: `multipart/form-data`
- **Form Fields**: `file` *(required)*, `imageType` *(optional, default `DESCRIPTION`)*.
- **Response `200 OK`**: 1 object `UploadedImageResponse` như trên.

### 1.3. Hủy ảnh tạm (khi người dùng hủy đăng sản phẩm)

- **Method & Endpoint**: `DELETE /api/media/temp/{token}`
- **Response `200 OK`**:
```json
{
  "message": "Đã hủy và xóa ảnh tạm thành công"
}
```
- **Lưu ý**: Chỉ chủ sở hữu ảnh tạm hoặc `ADMIN` mới có quyền hủy. Ảnh tạm chưa gắn vào sản phẩm sẽ tự động được dọn dẹp định kỳ sau **24 giờ**.

---

## 2. Tạo sản phẩm có nhiều ảnh & Rich Text Description

- **Method & Endpoint**: `POST /api/products`
- **Content-Type**: `application/json`

**Request Body (tương thích ngược với API cũ):**
```json
{
  "sku": "ST25-5KG-01",
  "name": "Gạo ST25 Sóc Trăng Hữu cơ Túi 5kg",
  "brand": "HTX Mỹ Xuyên",
  "price": 185000,
  "quantity": 200,
  "minOrderQuantity": 1,
  "maxOrderQuantity": 50,
  "categoryId": 2,
  "userId": 5,
  "status": "ACTIVE",
  "description": "<h2>Giới thiệu sản phẩm</h2><p>Gạo <strong>ST25</strong> thơm tự nhiên.</p><figure data-align=\"center\"><img src=\"/uploads/products/2026/12/desc-1.jpg\" alt=\"Cánh đồng lúa\" width=\"640\" /><figcaption>Thu hoạch tại Sóc Trăng</figcaption></figure><p>Đóng gói hút chân không 5kg.</p>",
  "galleryImages": [
    {
      "tempToken": "9e8c3f6f7f9a4b7391c0f8a1e7d54321",
      "isPrimary": true,
      "sortOrder": 0
    },
    {
      "imageUrl": "/uploads/products/2026/12/gallery-2.jpg",
      "isPrimary": false,
      "sortOrder": 1
    }
  ]
}
```

> **Tương thích ngược**: Nếu Frontend cũ chỉ gửi `imageUrl` (không gửi `galleryImages`), Backend tự động tạo 1 bản ghi `GALLERY` với `isPrimary = true, sortOrder = 0` và đồng bộ `products.image_url`.

**Response `200 OK`:**
```json
{
  "id": 18,
  "sku": "ST25-5KG-01",
  "name": "Gạo ST25 Sóc Trăng Hữu cơ Túi 5kg",
  "brand": "HTX Mỹ Xuyên",
  "price": 185000,
  "contactForPrice": false,
  "quantity": 200,
  "minOrderQuantity": 1,
  "maxOrderQuantity": 50,
  "description": "<h2>Giới thiệu sản phẩm</h2><p>Gạo <strong>ST25</strong> thơm tự nhiên.</p><figure data-align=\"center\"><img src=\"/uploads/products/2026/12/desc-1.jpg\" alt=\"Cánh đồng lúa\" width=\"640\"><figcaption>Thu hoạch tại Sóc Trăng</figcaption></figure><p>Đóng gói hút chân không 5kg.</p>",
  "imageUrl": "/uploads/products/2026/12/a1b2c3d4-e5f6-7890-abcd-1234567890ab.jpg",
  "status": "ACTIVE",
  "categoryId": 2,
  "categoryName": "Nông nghiệp",
  "userId": 5,
  "sellerName": "HTX Mỹ Xuyên",
  "galleryImages": [
    {
      "id": 101,
      "productId": 18,
      "imageUrl": "/uploads/products/2026/12/a1b2c3d4-e5f6-7890-abcd-1234567890ab.jpg",
      "imageType": "GALLERY",
      "isPrimary": true,
      "sortOrder": 0,
      "createdAt": "2026-12-03T09:40:00"
    },
    {
      "id": 102,
      "productId": 18,
      "imageUrl": "/uploads/products/2026/12/gallery-2.jpg",
      "imageType": "GALLERY",
      "isPrimary": false,
      "sortOrder": 1,
      "createdAt": "2026-12-03T09:40:00"
    }
  ],
  "descriptionImages": [
    {
      "id": 103,
      "productId": 18,
      "imageUrl": "/uploads/products/2026/12/desc-1.jpg",
      "imageType": "DESCRIPTION",
      "isPrimary": false,
      "sortOrder": 0,
      "createdAt": "2026-12-03T09:40:00"
    }
  ],
  "createdAt": "2026-12-03T09:40:00",
  "updatedAt": "2026-12-03T09:40:00"
}
```

---

## 3. Chỉnh sửa & Chi tiết sản phẩm

- **Chỉnh sửa**: `PUT /api/products/{id}`
  - Hỗ trợ cập nhật `description` (Rich Text HTML) và `galleryImages` (thêm/xóa/đổi thứ tự/đổi ảnh đại diện). Admin có thể chỉnh sửa sản phẩm của HTX bằng JWT của Admin. Khi tạo sản phẩm, `userId` chỉ định gian hàng đích và mặc định là tài khoản gửi yêu cầu.
  - Tự động đồng bộ bảng `product_images` loại `DESCRIPTION` theo các thẻ `<img src>` thực sự tồn tại trong HTML đã làm sạch.
  - Ảnh cục bộ bị gỡ bỏ khỏi sản phẩm sẽ chỉ bị xóa file vật lý sau khi transaction commit **nếu không còn bản ghi/sản phẩm nào khác tham chiếu**.
- **Chi tiết sản phẩm**: `GET /api/products/{id}`
  - Trả về đầy đủ `description`, `imageUrl`, `galleryImages` (chỉ gồm `GALLERY`) và `descriptionImages` (chỉ gồm `DESCRIPTION`).
- **Danh sách sản phẩm**: `GET /api/products`
  - Trả về `Page<ProductResponse>` kèm `imageUrl` và `galleryImages` (không trả `DESCRIPTION` trong danh sách để tối ưu cho `ProductCard`).

---

## 4. Quản lý riêng hình ảnh của sản phẩm

| Chức năng | Method | Endpoint | Body / Query |
| :--- | :--- | :--- | :--- |
| Lấy danh sách ảnh sản phẩm | `GET` | `/api/products/{productId}/images` | Query: `imageType=GALLERY\|DESCRIPTION` (tùy chọn) |
| Thêm nhiều ảnh vào sản phẩm | `POST` | `/api/products/{productId}/images` | Body: `ProductImageRequest[]` |
| Đặt ảnh đại diện (Primary) | `PATCH` | `/api/products/{productId}/images/{imageId}/primary` | Chỉ áp dụng cho ảnh `GALLERY`; tự động đồng bộ `products.image_url` |
| Sắp xếp thứ tự ảnh Gallery | `PUT` | `/api/products/{productId}/images/reorder` | Body: `{ "imageIds": [102, 101] }` |
| Xóa ảnh khỏi sản phẩm | `DELETE` | `/api/products/{productId}/images/{imageId}` | Nếu xóa ảnh đại diện, tự động chọn ảnh Gallery kế tiếp làm đại diện |

---

## 5. Chính sách bảo mật Rich Text & Upload

- **HTML Allowlist (Jsoup)**: Cho phép `p`, `br`, `h2`, `h3`, `h4`, `strong`, `b`, `em`, `i`, `u`, `s`, `del`, `span`, `mark`, `blockquote`, `hr`, `ul`, `ol`, `li`, `a`, `img`, `figure`, `figcaption`, `table`, `thead`, `tbody`, `tr`, `th`, `td`.
- **Chặn tuyệt đối**: `<script>`, `<iframe>`, `<object>`, `<embed>`, `<form>`, mọi thuộc tính `on*`, `javascript:`, `vbscript:`, `data:`, `blob:`, `file:`, đường dẫn máy cá nhân (`C:\...`), và Path Traversal (`..`).
- **Inline style allowlist**: Chỉ giữ lại `color`, `background-color`, `text-align`, `width`, `max-width`, `height`, `margin*`, `float`, `display`.
- **Mã lỗi HTTP**:
  - `400 Bad Request`: File rỗng, sai định dạng/magic bytes, quá dung lượng, ảnh tạm hết hạn, dữ liệu sản phẩm không hợp lệ, đặt ảnh `DESCRIPTION` làm ảnh đại diện.
  - `403 Forbidden`: Dùng ảnh tạm của tài khoản khác, chỉnh sửa/xóa ảnh sản phẩm không thuộc quyền sở hữu, hoặc role `COSTUMER` gọi API upload/quản lý ảnh.
  - `404 Not Found`: Không tìm thấy sản phẩm, ảnh hoặc mã ảnh tạm.
