# HTX — Baseline hiệu năng Phase 0

Revision `07b8f0709bb1b63b9fdeaac585b27b40dfc43f3c`, đo ngày 17/12/2026 trên Windows local. Frontend Vite production build, Java 25, Spring Boot 4.2.0, PostgreSQL 18.3. Backend và PostgreSQL chạy qua loopback. Dataset tổng hợp gồm 160 sản phẩm, 944 review và 164 danh mục. Schema clone từ fixture cô lập đã có, do Hibernate tạo. JAR chạy `ddl-auto=validate`. Kết quả này là baseline cục bộ cho workload đọc đã đo.

## Frontend

Build từ snapshot bằng `tsc -b` và Vite 6.4.6 với config loader runner, manifest bật để kiểm tra tệp đầu vào. Dùng dependency đã cài tại workspace với lockfile trùng commit. Build thành công trong 33,81 s. Liquid Glass ở OFF. Vite báo cảnh báo entry chunk lớn.

| File / nhóm | Raw | Gzip |
| --- | ---: | ---: |
| Entry JS | 2.407,32 kB | 638,63 kB |
| Tổng 7 tệp JS | 2.593,43 kB | 710,32 kB |
| Tệp CSS | 146,15 kB | 23,48 kB |
| Chunk glass-layer | 117,35 kB | 43,75 kB |

Gzip là kích thước nén tại build, không phải byte thực truyền từ cấu hình Nginx. Kiểm tra production preview bằng trình duyệt.

Đo đóng góp module bằng Rollup `chunk.modules[].renderedLength` trên entry. Các nhóm lớn gồm `react-dom` 653.811 B, `recharts` 604.665 B, `prosemirror-view` 250.180 B và `@tiptap/core` 205.169 B. Đây là số liệu trung gian trước minify/gzip dùng để chọn module cần tách. Chưa kiểm chứng coverage và mức độ trùng phiên bản ở runtime.

| Route đã mở | Entry script | Tài nguyên API riêng biệt quan sát được | Tổng mục tài nguyên quan sát được |
| --- | --- | ---: | ---: |
| Trang chủ `/` | 2.407,32 kB | 5 | 10 |
| `/products?sort=rating_desc` | 2.407,32 kB | 3 | 22 |
| `/products/153` | 2.407,32 kB | 7 | 26 |
| `/login` | 2.407,32 kB | 0 | 18 |

Asset inventory đo các URL đã quan sát ở trạng thái trang, chưa đếm được request trùng hoặc waterfall. Cache giữa các lần điều hướng chưa được kiểm soát. Homepage OFF có 0 canvas. Trang chủ hiển thị top-rated từ API, danh sách rating và trang chi tiết truy cập được. FCP, LCP, CLS, TBT, transferred bytes và initial chunks của trang sau đăng nhập chưa được xác minh. Công cụ browser hiện tại chỉ trả asset inventory và không cung cấp Performance Timeline trong phạm vi đọc.

## Backend HTTP

Mỗi API benchmark warm-up 5, 120 request, 8 worker song song với Node fetch. Đọc toàn body JSON. Đo số SELECT trên một request riêng trước benchmark bằng `pg_stat_statements`, không tính BEGIN. Mẫu là một lượt warm local, có biến động giữa các lần chạy.

| Endpoint | Body bytes | SELECT | RPS | Avg ms | P50 ms | P95 ms | P99 ms | Lỗi |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `/api/products?page=0&size=12` | 8.279 | 3 | 406,7 | 17,8 | 16,3 | 30,8 | 46,1 | 0/120 |
| `/api/products?sortBy=rating&sortDir=desc&page=0&size=12` | 8.240 | 3 | 362,4 | 20,1 | 17,1 | 35,2 | 44,6 | 0/120 |
| `/api/products/top-rated?page=0&size=8` | 5.609 | 3 | 408,3 | 18,9 | 12,4 | 47,2 | 61,1 | 0/120 |
| `/api/products/153` | 662 | 4 | 514,1 | 15,2 | 13,1 | 33,0 | 39,4 | 0/120 |
| `/api/categories?tree=true` | 26.391 | 165 | 77,9 | 101,4 | 72,4 | 232,2 | 257,0 | 0/120 |
| `/api/reviews/product/153/summary` | 100 | 2 | — | — | — | — | — | — |
| `/api/users/public-stores` | 54.557 | 1 | — | — | — | — | — | — |

Khởi động JAR trong 11,85 s theo Spring, 12,499 s theo thời gian tiến trình. Tại thời điểm lấy mẫu JVM, working set 392,3 MiB, private memory 445,8 MiB, 65 OS thread, 60 thread từ JVM dump. G1 heap 144 MiB committed, dùng 94,5 MiB ở một thời điểm đo. Metaspace dùng 93,55 MiB, là một phần non-heap. CPU tiến trình tích lũy 53,53 giây tại snapshot, chưa có CPU theo khoảng benchmark. `jstat` lỗi attach trong sandbox, chưa có tần suất và pause GC. JVM chạy theo cấu hình mặc định của máy thử, chưa giới hạn như VPS.

## PostgreSQL

`EXPLAIN (ANALYZE, BUFFERS)` chạy trên câu SELECT lấy từ repository, với tham số rỗng và LIMIT như API. Top-rated 2,261 ms, rating sort 1,777 ms. Hai plan đều có HashAggregate một vòng. CTE quyền có Recursive Union một vòng với 5 dòng trên fixture. Cây danh mục dùng 1 SELECT root và 164 SELECT children, khớp số node.

| Bảng | Table bytes | Index bytes | Seq scans tích lũy | Index scans tích lũy |
| --- | ---: | ---: | ---: | ---: |
| categories | 49.152 | 32.768 | 9.847 | 784 |
| product_images | 8.192 | 32.768 | 737 | 0 |
| products | 57.344 | 32.768 | 1.428 | 80 |
| reviews | 139.264 | 40.960 | 924 | 0 |
| user_category_permissions | 16.384 | 49.152 | 2.802 | 1.376 |
| users | 57.344 | 32.768 | 2.165 | 392 |

Setting `shared_buffers=128 MiB`, `work_mem=4 MiB`, `max_connections=100`, `effective_cache_size=4 GiB`. 10 kết nối ứng dụng đã mở. Một snapshot sau khi tải kết thúc có 0 phiên chờ lock và 0 idle in transaction. Working set backend PostgreSQL chính 32,5 MiB chỉ là số của tiến trình chính, chưa gồm các worker và không đại diện RAM toàn cluster. Danh mục scan tích lũy từ các lệnh fixture và chạy thử, chưa dùng để suy ra index thừa.

## Tái đo và giới hạn

- Dùng cùng snapshot, seed, số lượng worker, số request và cấu hình DB cho các phép so sánh. Giữ nguyên quyền truy cập, ảnh và shape JSON khi đổi implementation.
- Backend compile ghi AccessDeniedException của javac khi đóng JAR cache trong sandbox Windows. Bytecode đã được tạo từ snapshot, sau đó `jar:jar spring-boot:repackage` thành công và JAR khởi động. Chưa chạy full regression ở Phase 0.
- Chưa đo VPS/Linux, schema migration triển khai, dataset 1k/10k/100k, tải dài, traffic ghi, SSE/chat, upload, contention, profiling render và GPU, hoặc Docker image. Không có kết luận PASS cho VPS 1/2/4 GB.
- Bộ đo cục bộ dùng `task/target/performance-phase0-07b8f07` cho log build/runtime, manifest, baseline JSON và query plan. Fixture Phase 0 nằm trong cluster PostgreSQL test loopback.
