# TASK-013 — Review độc lập vòng 1/2

**Kết luận — FAIL.** Hai API xếp hạng có N+1 đã đo trên PostgreSQL. Xếp hạng còn bỏ sót sản phẩm công khai ở cây danh mục sâu. Hàng sao tràn khỏi ProductCard ở viewport 320 px và màn quản lý HTX quảng bá một tùy chọn sắp xếp mà API quản lý bỏ qua.

## Revision và phạm vi

| Hạng mục | Giá trị |
| --- | --- |
| Working mode và vai trò | DEV_REVIEW, Developer Antigravity, Reviewer Codex, vòng 1/2 |
| Branch | `feat/task-013-top-rated-products-and-card-rating` |
| Baseline | `b0b122f` |
| Frozen revision | `979e551f5a30421199955f0498159558b79fd0b6` |
| Git diff | 16 file, +779/-22. Backend 7, Frontend 6, tài liệu 3. Đối chiếu `git diff --stat` và `--name-status b0b122f..979e551`. |
| Phạm vi | API danh sách/xếp hạng/chi tiết công khai, quyền hiển thị và rating summary, truy vấn ảnh và rating, ProductCard, sort, section trang chủ và các caller trực tiếp. Thay đổi khớp danh sách PO giao, không đổi migration, schema hoặc pom.xml. |
| Bàn giao | Chưa có `TASK-013-DEV.md`. Dùng chỉ định DEV_REVIEW và thông tin bàn giao trong yêu cầu của Project Owner. `TASKS.md:291` còn ghi SINGLE_AGENT. Đầu và cuối phiên HEAD đúng revision, source sạch. Cẩm nang BE đang có thay đổi chưa commit cùng một số tài liệu untracked có sẵn và được giữ nguyên. |

## Critical Findings

Không phát hiện Critical trong phạm vi đã review.

## High Findings

### TASK013-H1 · Confirmed · N+1 khi ánh xạ trang xếp hạng

`ProductRepository.java:137–142,240–245` dùng JOIN để lọc, trong khi SELECT chỉ lấy Product. `Product.java:86–92` giữ liên kết category và user ở LAZY. `ProductResponse.java:127–131` đọc tên danh mục, tên và xác minh HTX cho từng Product trong `ProductService.java:113–125`. Truy vấn ảnh và rating đã batch, còn việc nạp các quan hệ to-one tăng tuyến tính. Lỗi tồn tại trên đường danh sách cơ sở và được mang sang cả hai đường xếp hạng mới.

- **Bằng chứng và tác động.** Trên PostgreSQL 18.3 fixture có một danh mục và một HTX riêng cho mỗi sản phẩm, một request trả 50 sản phẩm thực hiện **104 SELECT**. 100 SELECT dùng để lấy danh mục và HTX. Tiêu chí hiệu năng yêu cầu số query không tăng tuyến tính theo page size.
- **Sửa tối thiểu.** Fetch hai quan hệ to-one trong truy vấn dữ liệu, hoặc chọn projection chứa các cột ProductResponse cần dùng. Giữ count query phù hợp và tiếp tục batch ảnh.
- **Regression.** Giữ fixture có nhiều HTX/danh mục khác nhau, đo page size 8/20/50 và kiểm tra số SELECT hằng số trên cả top-rated và rating sort.

## Medium Findings

### TASK013-M1 · Confirmed · PostgreSQL tính AVG và COUNT nhiều lần cho cùng tập đánh giá

`ProductRepository.java:175–189,273–295` dùng hai correlated subquery độc lập để tính AVG và COUNT. Top-rated còn kiểm tra EXISTS, và `ProductService.java:113–139` đọc aggregate của các ID lần nữa để ánh xạ response. `EXPLAIN (ANALYZE, BUFFERS)` trên câu SQL do Hibernate sinh cho thấy hai aggregate chạy 158 lần mỗi nhánh ở top-rated và 160 lần mỗi nhánh ở rating sort, dù chỉ trả trang 8 hoặc 12. Tác động là DB tổng hợp lặp trước khi LIMIT, ngoài chi phí N+1 đã đo.

- **Sửa tối thiểu.** Tổng hợp mỗi product ID một lần trong truy vấn dữ liệu xếp hạng, dùng lại AVG/COUNT cho cả ORDER BY và response. Giữ cùng điều kiện hợp lệ và count dành cho phân trang.
- **Regression.** Đối chiếu plan với dữ liệu đại diện lưu lượng và phân bố review, cùng các ca tie-break theo điểm thô, số lượt, thời điểm tạo và ID. So sánh count, tập kết quả và thời gian với baseline.

### TASK013-M2 · Confirmed · Xếp hạng thiếu sản phẩm thuộc danh mục được cấp quyền ở độ sâu lớn hơn ba

`ProductRepository.java:140–171,243–269` và các count query đi lên tối đa ba cha. Chính sách đang dùng khi mở chi tiết gọi `CategoryPermissionService.java:100–139,219–225`, duyệt cây con đệ quy. `CategoryService.java:48–67,92–105` không áp giới hạn độ sâu tương ứng khi tạo hoặc đổi danh mục cha.

- **Bằng chứng.** Trên PostgreSQL cô lập, HTX được APPROVED kèm quyền bao gồm hậu duệ ở root. Sản phẩm có 4,5 sao nằm cách root 4 cạnh. Detail trả ID 9 với `publiclyVisible=true`, danh sách rating của HTX trả `totalElements=0`, top-rated giảm từ 158 xuống 157 sản phẩm. Truy vấn danh sách cơ sở đã có cùng giới hạn ở baseline và hai truy vấn mới lặp lại giới hạn đó.
- **Sửa tối thiểu.** Dùng predicate công khai nhất quán với phạm vi danh mục thực, áp dụng cho data và count. Giữ hành vi legacy đã được duyệt.
- **Regression.** Thêm ca quyền trực tiếp, quyền bao gồm hậu duệ sâu hơn ba và quyền bị thu hồi. Đối chiếu cùng một product trên detail, top-rated và rating sort.

### TASK013-M3 · Confirmed · Hàng rating tràn khỏi thẻ ở 320 px

`ProductRatingRow.tsx:28–65` đặt năm sao 14 px và điểm/lượt đánh giá cùng hàng. `TopRatedProductsSection.tsx:96–100` giữ lưới hai cột trên mobile. Với fixture chỉ có hai lượt đánh giá, browser ở viewport thiết lập 320 px đo hàng rộng 99 px, mép phải lượt đánh giá tại x=158, vượt mép phải ARTICLE x=145 khoảng **13 px**. Kiểm tra này chỉ dùng dữ liệu thật trả từ API thử.

- **Sửa tối thiểu.** Cho phần điểm/lượt xuống dòng hoặc co cụm sao và khoảng cách ở thẻ hẹp, giữ thứ tự và khả năng đọc.
- **Regression.** Đo khung ở 320/375 px cho trang chủ và danh sách với sao lẻ, tên dài và lượt đánh giá nhiều chữ số.

### TASK013-M4 · Confirmed qua source · Màn quản lý HTX hiện sort rating nhưng Backend fallback

`ProductSort.tsx:12–17` thêm rating vào map dùng chung. `HTXProductListPage.tsx:143–153,784–793` dùng tất cả khóa map trên dropdown và gửi `sortBy=rating` vào API quản lý. `ProductController.java:37–38,84–100,231–238` dùng whitelist riêng, không có rating, nên sắp xếp theo `createdAt` trong khi dropdown hiển thị “Đánh giá cao nhất”. Các card quản lý còn nhận mặc định 0/0 vì `ProductModerationService.java:99–107` gọi overload không nạp rating tại `ProductResponse.java:69–70`. Ca màn quản lý được đối chiếu qua source, chưa chạy UI đăng nhập HTX.

- **Sửa tối thiểu.** Giới hạn tùy chọn mới ở caller dùng API public. Chỉ hiển thị rating ở caller quản lý khi response có số liệu đáng tin cậy hoặc khi API quản lý được bổ sung theo phạm vi được duyệt.
- **Regression.** Kiểm tra danh sách public vẫn chọn được rating và màn quản lý chỉ gửi các sort mà API quản lý hỗ trợ. Kiểm tra card quản lý của sản phẩm đã có đánh giá.

## Low Findings

### TASK013-L1 · Confirmed qua source · Nhánh rating bỏ qua sortDir

`ProductController.java:48–65` nhận `sortDir` dùng chung, nhưng nhánh rating luôn chọn query DESC cố định tại `ProductRepository.java:175–189`. Frontend mới chỉ gửi DESC nên luồng được thiết kế hoạt động. Client gửi ASC vẫn nhận DESC. Chốt DESC-only với lỗi/contract rõ ràng hoặc triển khai direction theo whitelist. Thêm ca kiểm thử cho ASC và giá trị không hợp lệ theo contract đã chốt.

## Database Query Performance

- `ReviewRepository.java:70–80` lọc đánh giá ACTIVE gốc, không null, trong 1–5 và GROUP BY product ID, một lượt theo page. Các query xếp hạng chạy ở DB, dùng AVG thô trước làm tròn, sau đó COUNT, `createdAt` và ID. Query count lọc cùng điều kiện, không JOIN trực tiếp review vào tập sản phẩm và không nhân bản sản phẩm. API summary dùng cùng tập review hợp lệ. `ProductResponse` thêm `double` và `long` trong file DTO hiện tại, không đổi trường cũ hay thêm dữ liệu cá nhân người đánh giá. AVG bị giới hạn 1–5 hoặc trả 0.0/0 khi không có review hợp lệ.
- `EXPLAIN (ANALYZE, BUFFERS)` trên SQL sinh thực tế với tham số tương ứng, PostgreSQL 18.3, 160 sản phẩm/944 review. Top-rated 36,37 ms và rating sort 41,27 ms ở lần đo này, với 158/160 vòng lặp ở **mỗi** aggregate. Schema thử do Hibernate tạo. Các index mô tả bởi V2 cho `reviews.product_id`, `reviews.parent_id`, product category/user và V5 cho approval/public visibility đã được đọc từ source. Chưa đo plan với bộ index migration hoặc bản sao production, nên kết quả scan này chỉ chứng minh số lần tổng hợp lặp và không dùng để đề xuất thêm index.
- Backend đọc 14 trang rating với keyword và size 12. Tổng 160 ID riêng biệt, 14 trang, cuối danh sách có hai sản phẩm 0.0/0. Top-rated trả 158 sản phẩm, cùng thứ tự với phần đã đánh giá ở trang đầu. Kết hợp keyword, category và seller trả đúng một sản phẩm. Price ASC cũ trả kết quả tăng dần. Chưa có API lọc khoảng giá ở baseline, ghi trong Out-of-scope.

### Benchmark HTTP nhẹ

Mỗi endpoint warm-up 5 request, đo 120 request, 8 concurrent bằng Node fetch loopback, Java 25 và PostgreSQL 18.3 trên cùng máy. Dataset 160 sản phẩm/944 review. Đơn vị latency ms.

| API | RPS | Trung bình | P95 | P99 | Lỗi |
| --- | ---: | ---: | ---: | ---: | ---: |
| `/api/products/top-rated?page=0&size=8` | 53.9 | 144.6 | 243.1 | 297.7 | 0/120 |
| `/api/products?sortBy=rating&sortDir=desc&page=0&size=12` | 47.9 | 163.8 | 235.5 | 275.4 | 0/120 |
| `/api/products/153` | 361.2 | 21.8 | 41.0 | 44.2 | 0/120 |

CPU và số kết nối DB trong lúc tải chưa đo. Số liệu chỉ áp dụng cho fixture và máy thử này.

## N+1 Query Evidence

Đếm qua `pg_stat_statements` trong PostgreSQL cô lập, reset thống kê trước từng request. Cả ba API top-rated, danh sách rating và danh sách mặc định cho cùng số SELECT theo nhóm.

| Page size | List | Count | Image batch | Rating batch | Category | Seller | Tổng |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 8 | 1 | 1 | 1 | 1 | 8 | 8 | 20 |
| 20 | 1 | 1 | 1 | 1 | 20 | 20 | 44 |
| 50 | 1 | 1 | 1 | 1 | 50 | 50 | 104 |

ProductCard đọc trực tiếp hai trường DTO. Không thấy gọi rating summary theo từng card trong trace source. Detail có truy vấn summary riêng qua hook của khu vực review.

## API Security Evidence

- Diff `SecurityConfig.java:97–103` chỉ thêm GET public. Các matcher quản lý và quyền ghi giữ nguyên. Guest fixture gọi top-rated, danh sách rating và chi tiết thành công. Test đi qua `springSecurityFilterChain`. Truy vấn dùng param binding cho keyword/category/user, sort rating đi vào query cố định, các sort còn lại dùng whitelist. Size clamp về 1–100, page âm về 0, page chữ trả 400 qua HTTP.
- Integration test trên PostgreSQL xác nhận sản phẩm INACTIVE/DELETED/PENDING không lọt top-rated. Runtime vô hiệu xác minh một HTX fixture làm chi tiết trả 404 và tổng top-rated giảm một. Chính sách quyền danh mục sâu sai theo hướng bỏ sót sản phẩm hợp lệ như M2. Không phát hiện quyền ghi mới hoặc trả PII reviewer qua SKU/card response trong phạm vi kiểm tra.
- Cập nhật fixture review ACTIVE → HIDDEN → ACTIVE và refetch API làm điểm/lượt đổi 4.5/2 → 4.0/1 → 4.5/2, đồng thời sản phẩm mất rồi lấy lại vị trí đầu. Các thao tác này thay đổi trực tiếp fixture PostgreSQL cô lập. Luồng thao tác thật từ UI admin chưa được kiểm tra.

## Frontend Runtime Evidence

| Hạng mục | Kết quả thực tế |
| --- | --- |
| Trang chủ | Chrome in-app tải API thật trên local, hiển thị 8 card. Thứ tự đầu khớp API. Card 4.5 có 5 nền sao và sao cuối phủ vàng 50%, điểm và số lượt đi cùng. Chỉ có dữ liệu fixture PostgreSQL. |
| Xem tất cả, F5, phân trang | Điều hướng `/products?sort=rating_desc`. Tùy chọn “Đánh giá cao nhất” vẫn được chọn sau reload. Trang 2 giữ sort trong URL và card đầu thay đổi. Nút dạng danh sách vẫn hiển thị hàng rating. |
| Bộ lọc và chi tiết | Chọn HTX fixture và áp dụng filter giữ `sort=rating_desc&storeId=9`. Card hiện 4.5/2, trang chi tiết của cùng sản phẩm hiện 4.5/5 và 2 lượt đánh giá. |
| Responsive | Kiểm tra viewport thiết lập 1280/768/375/320 px. Viewport nội dung lần lượt 1265/753/360/305 px do thanh cuộn. Hàng sao còn vừa ở desktop/tablet, ở 375 px thành phần cuối vượt vùng nội dung khoảng 1 px, ở 320 px vượt mép ARTICLE 13 px (M3). Đã khôi phục viewport sau phép đo. |

## Test Evidence độc lập

| Lệnh / môi trường | Kết quả |
| --- | --- |
| `task/.\mvnw.cmd test` | Exit 1, wrapper lỗi khởi tạo Maven trên máy này. Chạy lại bằng Maven 3.9.11 cache cục bộ với `-o`, `-Dmaven.repo.local=<cache>`, `test package` và datasource chỉ định H2 in-memory. |
| Backend full H2 | Exit 0, **121/121**, 0 fail/error/skip, Maven báo 22 lớp test chạy. TopRated 3/3, ProductModerationIntegrationTests 7/7, ProductDeleteIntegrationTest 6/6, ProductVisibilityPolicyTest 5/5. Log `task/target/task-013-review-h2.log`. |
| Backend PostgreSQL | Exit 0, **21/21** với `-Dtest=TopRatedProductsAndRatingIntegrationTest,ProductModerationIntegrationTests,ProductDeleteIntegrationTest,ProductVisibilityPolicyTest`, PostgreSQL 18.3, datasource kết nối duy nhất cluster riêng trên 127.0.0.1:55473, DB `task013_suites`, `create-drop`. Log `task/target/task-013-review-pg.log`. |
| Frontend | `npm run typecheck` exit 0. `npm run lint` exit 0, 0 lỗi và 5 warning sẵn có, gồm cảnh báo Fast Refresh trên ProductSort. Build tương đương package script `tsc -b` rồi `vite.build`, dùng config loader runner với `__dirname` khai báo trong tiến trình do sandbox Windows, exit 0 và cảnh báo chunk lớn. |
| Cách ly thao tác xóa | `TopRatedProductsAndRatingIntegrationTest.java:72–77` xóa toàn bộ reviews, cart_items, order_items và products trong setUp, không tự khóa profile/DB. Bản test đã chạy với URL H2 bắt buộc ở full suite và URL PostgreSQL bắt buộc ở DB thử riêng sau khi đối chiếu tên. Runtime dùng DB khác `task013_runtime`, không trỏ tới DB vận hành. Không dùng dữ liệu thật. |

### Độ bao phủ của ba test mới

Có assertion thực qua MockMvc và security filter cho rating hợp lệ, response của guest, ẩn review, ẩn/xóa/chờ duyệt sản phẩm, rating summary, thứ tự theo AVG/COUNT và phân trang. Ca child dùng rating null, chưa chứng minh predicate loại child có rating hợp lệ. Mặc định numeric trong JsonNode có thể cho 0 khi field vắng mặt, nên các assertion 0/0 nên kiểm tra sự hiện diện field. Test setUp xóa cả bảng và thiếu bảo vệ tại chỗ, nên Developer nên dùng profile bắt buộc hoặc fixture rollback scoped. Cần thêm độ sâu danh mục, query count ổn định, tie-break ngày/ID và hai AVG khác nhau nhưng cùng điểm hiển thị làm tròn.

## Not Verified

- Admin sửa/ẩn/hiện/xóa review hoặc sản phẩm qua UI và refetch trình duyệt toàn trình. Suite đã kiểm tra product moderation/deletion, runtime đã kiểm tra tác động của dữ liệu fixture; các kết quả này không bao gồm UI admin.
- Màn quản lý HTX đăng nhập, mọi trang category/store/related qua trình duyệt, trạng thái lỗi và retry bằng mô phỏng lỗi mạng, thẻ có lượt đánh giá cực lớn, các tỷ lệ sao lẻ 1.5/3.2/4.9 trực tiếp. Công thức fill đã đối chiếu từ source và ca 4.5 chạy thực tế.
- Kế hoạch truy vấn với schema/index vận hành, CPU/kết nối dưới tải và khả năng chịu tải ngoài benchmark loopback.

## Out-of-scope Findings

- Backend public list ở baseline không có tham số min/max price. Sort price hiện có vẫn hoạt động. Hỗ trợ lọc theo khoảng giá cần contract riêng.
- Truy vấn public list baseline đã JOIN tối đa ba cấp và đọc lazy seller/category. Các API mới lặp lại hành vi này trong phạm vi TASK-013, nên hiệu ứng trên xếp hạng đã ghi vào H1/M2. Không mở audit sang các module khác.

## Đề xuất hành động tiếp theo

Giữ TASK-013 ở **Review**. Antigravity xử lý N+1 và aggregate lặp dựa trên số đo, đồng nhất visibility theo quyền danh mục, sửa tràn 320 px và giới hạn tùy chọn sort theo khả năng của từng API. Bổ sung test trực tiếp cho các phát hiện rồi bàn giao revision cố định cùng bằng chứng đo lại để Project Owner quyết định vòng 2/2.


## Bổ sung vòng 1/2 — Kiến trúc phân tầng

Đối chiếu trên `979e551f5a30421199955f0498159558b79fd0b6` với diff `b0b122f..979e551` và cẩm nang Backend phần 5 mục 3, dòng 216–221. `ProductController.java` là Controller duy nhất thay đổi trong diff. Phần bổ sung này thuộc vòng 1/2 và giữ nguyên kết luận **FAIL**.

### TASK013-M5 · Medium · Confirmed qua source · Controller quyết định cách truy vấn và lặp chính sách phân trang

| Tầng | Bằng chứng và đánh giá |
| --- | --- |
| Controller | `ProductController.java:47–65` khai báo `@RequestParam`, giá trị mặc định và `ResponseEntity` đúng trách nhiệm HTTP. Tuy nhiên dòng 58–62 nhận biết tiêu chí nghiệp vụ `rating`, tạo `PageRequest` và truyền cờ `true` để Service chọn truy vấn xếp hạng. Nhánh thường đi qua `buildSafePageable` tại dòng 64. Endpoint `/top-rated` tại dòng 72–78 gọi đúng use case, nhưng lại tự áp mức page ≥ 0 và size 1–100 rồi tạo `PageRequest`. Hai đoạn mới tại dòng 59–61 và 76–78 lặp quy tắc đã có tại dòng 231–238. |
| Service | `ProductService.java:90–109` chuẩn hóa keyword và gọi Repository đúng tầng. Quyết định xếp hạng bị chia đôi vì Controller nhận biết `rating`, còn Service chỉ nhận `boolean sortByRating` và chọn query. Overload mặc định truyền `false` ở dòng 93. Service đã có use case riêng `getTopRatedPublicProducts` và có thể giữ API rõ nghĩa này khi tiếp nhận page/size. |
| Repository | `ProductRepository.java:136–237,239–342` nhận `Pageable`, thực hiện điều kiện lọc, aggregate dùng để xếp hạng, sắp xếp, count và phân trang tại DB. Phần aggregate rating theo trang dùng `ReviewRepository.java:70–80`. Cách phân công các thao tác dữ liệu đúng tầng. Các phát hiện hiệu năng H1/M1 và nhất quán bộ lọc M2 vẫn áp dụng. |

- **Tác động.** Cùng chính sách phân trang có ba điểm duy trì. Khi thay giới hạn hoặc thêm kiểu sort, một nhánh có thể lệch hành vi. Chữ ký boolean làm luật chọn query phụ thuộc caller và bỏ mất thông tin `sortDir` trước khi Service xử lý.
- **Sửa tối thiểu.** Giữ binding, mặc định HTTP và trả response trong Controller. Để handler danh sách gọi một API Service nhận page/size và tiêu chí sort rõ nghĩa, bỏ overload boolean nếu không còn caller cần dùng. Để Service áp allowlist/fallback và chọn query dựa trên tiêu chí đã chuẩn hóa. Cho hai use case public dùng chung một phương thức Service nội bộ để giới hạn page/size, sau đó tạo `PageRequest` với sort phù hợp. Top-rated giữ truy vấn có thứ tự cố định. Có thể dùng kiểu tham số nhỏ nếu chữ ký cần gom nhóm. Giữ giới hạn hiện hành và tránh tạo một lớp hạ tầng phân trang chung cho toàn Backend.
- **Ranh giới diff.** `/manage` ở dòng 84–100 và helper sắp xếp ở dòng 231–238 đã có trong baseline. Chúng là mốc đối chiếu cho việc lặp logic và finding M4 hiện có. M5 chỉ yêu cầu sửa hai luồng public mà TASK-013 thay đổi.
- **Regression.** Kiểm tra hai endpoint public có cùng chính sách page âm và size ngoài biên, giữ default size 10 và 8 tương ứng. Kiểm tra sort cũ và fallback của danh sách public, thứ tự và tổng trang của rating. Giữ nguyên hành vi `/manage` trong refactor phân tầng này.

### Đối chiếu hợp đồng sortDir — TASK013-L1

- `ProductController.java:54–64,231–238` nhận `sortDir` mặc định `desc`. Các sort thường hiểu `asc` và fallback DESC. Với `sortBy=rating`, Controller không chuyển `sortDir` xuống Service. `ProductRepository.java:175–191` cố định DESC cho AVG và COUNT, rồi DESC cho thời điểm tạo và ID. Vì vậy `asc` hoặc giá trị sai ở nhánh rating đều bị bỏ qua theo source.
- `docs/CHANGELOG.md:14` và `ProductSort.tsx:14–21` chỉ công bố hoặc sử dụng rating DESC. `TopRatedProductsAndRatingIntegrationTest.java:178–187` chỉ xác minh DESC. Luồng FE hiện hành khớp contract đã nêu. L1 ghi nhận cách API xử lý direction ngoài contract còn im lặng. Endpoint `/top-rated` không nhận direction và có thứ tự cố định theo đặc tả.
- **Sửa tối thiểu.** Nếu giữ rating DESC-only, ghi rõ trong contract và xử lý tường minh direction ngoài hợp đồng tại ranh giới HTTP/Service, ví dụ trả 400 nếu PO chọn từ chối. Nếu PO yêu cầu ASC, thêm hướng được allowlist và giữ thứ tự ổn định ở DB. Bổ sung ca thiếu direction, DESC, ASC và giá trị không hợp lệ theo quyết định đó. Giữ L1 là phát hiện riêng về contract, không tính thêm một lỗi cùng hành vi.

Bổ sung này dựa trên diff, đối chiếu contract và đọc trực tiếp source tại revision đã khóa. Kết quả HTTP về giới hạn phân trang và rating DESC đã có ở phần Test Evidence vòng 1. Không chạy lại runtime cho direction ngoài contract trong phần bổ sung.


# TASK-013 — Review độc lập vòng 2/2

**Kết luận — FAIL.** Vòng 2 đã loại bỏ N+1, sửa tổng hợp rating, làm mỏng Controller và sửa tràn rating khỏi thẻ. Tìm kiếm trên danh sách đang xếp hạng vẫn làm mất sort, quyền danh mục vẫn bất nhất tại độ sâu vượt giới hạn và guard kiểm thử chưa bảo đảm cách ly trước khi khởi động Hibernate.

## Revision và phạm vi

- Branch `feat/task-013-top-rated-products-and-card-rating`, baseline `b0b122f`, vòng 1 `979e551f5a30421199955f0498159558b79fd0b6`, HEAD vòng 2 `27516741f5719e58011113eb45ae443a533c8869`.
- `git diff --stat` và `--name-status 979e551..2751674` khớp 15 file Developer bàn giao, +1.008/-359 dòng gồm 7 Backend, 4 Frontend, 4 tài liệu. Không đổi migration, schema hoặc pom.xml. Working tree của source sạch tại thời điểm kiểm tra. Tài liệu untracked có sẵn và cẩm nang BE được giữ nguyên. Bản cẩm nang tại HEAD có quy tắc Thin Controller, Service, Repository và checklist N+1 (`docs/cẩm nang code BE.md:249–285,446–451`).

## Đối chiếu vòng 1

| Finding | Trạng thái | Bằng chứng vòng 2 |
| --- | --- | --- |
| TASK013-H1 | **Fixed** | `ProductRepository.java:78–113,228–260,379–410` chọn dữ liệu seller, danh mục và rating trong projection. `ProductResponse.java:142–195` ánh xạ từ các cột và ảnh đã batch, không dereference Entity LAZY. `ProductService.java:174–178` đọc ảnh một lượt. PostgreSQL đo 3 SELECT ở cả bốn page size trên ba endpoint. Không đổi fetch type của entity. |
| TASK013-M1 | **Fixed** | CTE `review_agg` tổng hợp chung AVG/COUNT theo product, chỉ root ACTIVE với rating từ 1 đến 5. `ProductRepository.java:218–226,288–292,368–376,433–437` dùng AVG thô, COUNT, createdAt và id để xếp hạng. Projection làm tròn khi tạo response. Rating sort dùng LEFT JOIN và 0/0, top-rated dùng INNER JOIN. H2/PG suite có ca AVG thô khác nhau nhưng hiển thị cùng 4.7, reply có rating và kiểm tra trường JSON. HTTP đọc đủ 160 ID qua 14 trang không trùng. Fixture Admin ẩn rồi hiện một review qua HTTP trả điểm/lượt 4.5/2 → 4.0/1 → 4.5/2. |
| TASK013-M2 | **Partially Fixed** | CTE đệ quy có path chống lặp, chỉ mở rộng quyền APPROVED có includeDescendants, kiểm tra user của từng quyền trong data và count, dùng EXISTS chống nhân dòng và giữ LEGACY_APPROVED. Ca PostgreSQL sản phẩm ID 9 ở độ sâu 4 xuất hiện ở detail và danh sách rating. Suite xác minh quyền trực tiếp, hậu duệ và thu hồi qua HTTP. Giới hạn độ sâu 100 tiếp tục gây bất nhất đã tái hiện ở ca 101 (R2-02). |
| TASK013-M3 | **Fixed đối với hàng sao của thẻ** | `ProductRatingRow.tsx:28–62` flex-wrap, sao nhỏ ở mobile. Đã đo DOM ở 320/375/768/1280 px trên trang chủ và grid/list. Ở 320/375 px, kể cả card tên dài, điểm 4.9 và 1.000 lượt, mép phần điểm/lượt trên lưới còn cách mép thẻ 15 px. Đã thấy 1.5, 3.2, 4.5, 4.9 và 0 lượt. Trang vẫn cuộn ngang ở 320 px vì header ngoài ProductCard (R2-04). |
| TASK013-M4 | **Fixed** | `HTXProductListPage.tsx:790,885` giới hạn dropdown và đặt showRating=false cho card quản lý. Trên UI đăng nhập HTX, danh sách có Mới nhất, Cũ nhất, hai sort Giá và Tên A–Z. Chọn Cũ nhất vẫn tải sản phẩm thử. Chế độ lưới hiện sản phẩm đã có review nhưng 0 hàng rating. Public vẫn hiện rating. Không thấy luồng chọn rating trong UI quản lý, không thu riêng network trace của API quản lý. |
| TASK013-M5 | **Fixed** | `ProductController.java:47–68` chỉ bind và gọi Service ở hai API public. `ProductService.java:114–171` sở hữu whitelist, chọn Repository, clamp và direction; không phụ thuộc ResponseEntity. HTTP xác minh size mặc định 10/8, page âm về 0, size 500 về 100 và Price ASC hiện hữu. `/manage` giữ đường gọi và được mở bằng HTX fixture. Projection nằm trong package repository đúng trách nhiệm dữ liệu. |
| TASK013-L1 | **Fixed** | `ProductService.java:158–165` thực thi DESC-only. Qua HTTP, thiếu direction, desc, DeSc, rỗng và khoảng trắng đều 200, cùng thứ tự. asc, ASC và invalid đều 400. Top-rated giữ thứ tự cố định. |

## Phát hiện còn chặn nghiệm thu

### TASK013-R2-01 · High · Confirmed qua source · Guard test DB chạy muộn và không chứng minh cách ly

`TopRatedProductsAndRatingIntegrationTest.java:50,87–95,114–125` đọc metadata của datasource thật trước `repository.deleteAll()`, cải thiện so với vòng 1. Tuy nhiên `@BeforeEach` chạy sau khi context JPA đã khởi động, và `src/test/resources/application.properties:7` mặc định `ddl-auto=create-drop`. Guard không bảo vệ giai đoạn khởi tạo schema. Điều kiện PostgreSQL chỉ kiểm tra chuỗi URL chứa một trong ba tiền tố tên DB, không xác minh server, tài khoản hay môi trường thử. Sau khi qua kiểm tra, test xóa toàn bảng review, giỏ, order item, sản phẩm và quyền danh mục, kể cả dữ liệu ngoài fixture. `requestBatchId` ngẫu nhiên dùng cho dữ liệu tạo mới, không giới hạn phạm vi cleanup.

Sửa tối thiểu bằng datasource H2 in-memory cố định hoặc PostgreSQL được cấp riêng với tài khoản thử giới hạn quyền, kiểm tra cấu hình trước khi Spring tạo datasource/JPA, đặt validate/none cho PostgreSQL và dọn theo fixture hoặc rollback. Kiểm thử từ chối điều kiện không an toàn qua cấu hình/datasource giả, trước bất kỳ kết nối hoặc DDL nào. Ca âm độc lập với `ddl-auto=validate` trên bản sao fixture tên `review_guard_probe` bị từ chối ở dòng 122 đúng như dự kiến, 160 sản phẩm và 1.951 review được giữ nguyên. Kết quả này xác minh nhánh kiểm tra tên trước cleanup, không kiểm chứng bảo vệ DDL. Reviewer không thử trên DB vận hành.

### TASK013-R2-02 · Medium · Confirmed qua HTTP · Giới hạn 100 vẫn làm lệch quyền danh mục

Sáu data/count CTE có `cd.depth < 100` ở `ProductRepository.java:64,157,215,307,365,452`. `CategoryPermissionService.java:100–139,219–225` cho phép đi hết hậu duệ đã cấp ở trang chi tiết. Trên fixture PostgreSQL, sản phẩm 9 có review với quyền APPROVED từ root và includeDescendants. Sau khi đặt ở độ sâu 101, detail trả 200 và `publiclyVisible=true`, hai danh sách lọc theo HTX trả 0 và top-rated giảm từ 158 xuống 157. Đã trả fixture về độ sâu 4 sau phép đo.

Sửa tối thiểu bằng giới hạn nghiệp vụ thống nhất tại điểm tạo/đổi cây và cả hai đường đọc, hoặc dùng chung quy tắc duyệt hết cây có chống chu trình. Không nới điều kiện công khai. Thêm ca đối chiếu bốn API ở độ sâu biên 100/101, quyền chồng lấn và count.

### TASK013-R2-03 · Medium · Confirmed trên browser · Tìm kiếm làm mất sort rating

`HTX-FE/src/layouts/components/PublicHeader.tsx:85` điều hướng tới URL chỉ chứa q. Từ `/products?sort=rating_desc`, nhập từ khóa fixture vào thanh tìm kiếm rồi Enter. Trình duyệt tải đúng kết quả nhưng URL mất sort và dropdown chuyển về Mới nhất. F5, phân trang và bộ lọc HTX riêng vẫn giữ sort. Hành vi của header đã có ở baseline và nay ảnh hưởng trực tiếp tiêu chí nghiệm thu “tìm kiếm và lọc HTX giữ sort”.

Sửa tối thiểu bằng giữ sort hiện tại khi tìm kiếm từ trang danh sách, đồng thời reset page. Thêm browser regression cho kết hợp query và rating.

### TASK013-R2-04 · Low · Confirmed trên browser · Header làm trang cuộn ngang ở viewport 320 px

Body có `scrollWidth=349` với `clientWidth=305` ở viewport 320 px được thiết lập. DOM chỉ ra cụm Đăng nhập/Đăng ký đẩy mép phải tới 349 trong `PublicHeader.tsx:248–267`. Rating nằm trong ARTICLE. Ở 375 px trở lên, phép đo không thấy trang tràn. Header ngoài diff, ghi nhận vì tiêu chí nghiệm thu yêu cầu trang không cuộn ngang. Hướng sửa tối thiểu là để nhóm điều hướng có cách hiển thị phù hợp ở breakpoint hẹp, rồi đo lại cả trang chủ và danh sách.

## PostgreSQL — Query count, EXPLAIN và benchmark

- Cluster riêng PostgreSQL 18.3, 160 sản phẩm/944 review, gần như mỗi sản phẩm có một HTX và một danh mục riêng. Runtime dùng clone của schema do Hibernate tạo từ vòng 1 và khởi động với `ddl-auto=validate`. Đếm qua `pg_stat_statements` sau mỗi lần reset. Có một BEGIN READ ONLY ngoài 3 SELECT, không có SELECT riêng cho seller/category/rating.
- Phép đo R1 dùng schema Hibernate có cùng khối lượng dữ liệu. Clone R2 giữ một fixture quyền danh mục sâu đã tạo sau benchmark R1. Ngoài thay đổi fixture nhỏ này, cùng loại schema/index, cùng endpoint và workload. Số đo Developer trên schema clone từ HTX được dùng làm tham khảo riêng.

| Page size | R1 SELECT | R2 danh sách thường | R2 rating sort | R2 top-rated |
| ---: | ---: | ---: | ---: | ---: |
| 8 | 20 | 3 | 3 | 3 |
| 20 | 44 | 3 | 3 | 3 |
| 50 | 104 | 3 | 3 | 3 |
| 100 | Chưa đo | 3 | 3 | 3 |

`EXPLAIN (ANALYZE, BUFFERS)` tái sử dụng SQL lấy từ `pg_stat_statements` với giá trị bind tương ứng. Top-rated và rating sort có **HashAggregate loops=1** cho tập review, Recursive Union một lượt với 5 dòng trong fixture quyền. Count top-rated kiểm tra tồn tại đánh giá bằng semi-join, count rating sort không tổng hợp review. Không còn hai correlated aggregate AVG/COUNT chạy theo ứng viên.

| Query | R1 execution | R2 data | R2 count |
| --- | ---: | ---: | ---: |
| Top-rated, size 8 | 36.37 ms | 1.854 ms | 1.223 ms |
| Rating sort, size 12 | 41.27 ms | 1.497 ms | 1.302 ms |

Benchmark HTTP loopback, warm-up 5, 120 request/API, 8 concurrent. Đo trên fixture 160/944 trước khi thêm dữ liệu browser.

| API | R1 RPS / avg / P95 / P99 | R2 RPS / avg / P95 / P99 | R2 lỗi |
| --- | --- | --- | --- |
| Top-rated size 8 | 53.9 / 144.6 / 243.1 / 297.7 | 176.1 / 43.1 / 149.9 / 187.5 | 0/120 |
| Rating sort size 12 | 47.9 / 163.8 / 235.5 / 275.4 | 159.6 / 49.2 / 91.2 / 100.9 | 0/120 |
| Chi tiết ID 153 | 361.2 / 21.8 / 41.0 / 44.2 | 212.3 / 37.4 / 69.9 / 75.0 | 0/120 |

Latency tính bằng ms. Chi tiết chậm hơn trong mẫu thử đơn này, chưa xác định xu hướng hoặc nguyên nhân. Chưa đo CPU, kết nối đồng thời hoặc workload quy mô lớn.

## Test Evidence độc lập

| Hạng mục | Kết quả |
| --- | --- |
| Backend H2 | **123/123 PASS**, 0 fail/error/skip. Maven 3.9.11, Java 25, cache offline, `package` với H2 in-memory và datasource chỉ định. TopRated 5/5, ProductDelete 6/6, ProductModeration 7/7 và VisibilityPolicy 5/5. Log `task/target/task-013-r2-review-h2.log`. |
| PostgreSQL suites | **23/23 PASS**, 0 fail/error/skip. TopRated 5/5, ProductDelete 6/6, ProductModeration 7/7, VisibilityPolicy 5/5. Chạy Maven Surefire trên PostgreSQL 18.3 trong DB `task013_r2_regression` với `ddl-auto=validate`. Lần gọi `test` gặp lỗi javac Windows khi đọc/đóng JAR. Dùng thư viện cache và JAR ứng dụng đã đóng gói để tạo bytecode cho bốn suite rồi gọi `surefire:test`, exit 0. Log `task/target/task-013-r2-review-pg-all.log`. |
| Schema PostgreSQL | Suite chạy trên DB clone schema cô lập, áp riêng migration V5 thành công và `ddl-auto=validate`. Khi thử đối chiếu V2 trên schema đã được Hibernate dựng, constraint có sẵn làm script dừng. Không xác minh lại toàn chuỗi migration trên snapshot schema triển khai. HTTP runtime/benchmark dùng clone schema Hibernate của vòng 1. |
| Frontend | Typecheck, lint và build exit 0. Lint có 6 cảnh báo Fast Refresh, thêm một cảnh báo mới do export `MANAGED_PRODUCT_SORT_VALUES` tại ProductSort dòng 24. Build có cảnh báo chunk lớn. Chạy `tsc -b` rồi Vite config loader runner trong sandbox. |
| Test diff | Không thấy mất regression quan trọng. Test mới kiểm tra hiện diện field, reply có rating, ASC/invalid, AVG thô, danh mục sâu, ẩn/thu hồi và query count. `ProductDeleteIntegrationTest` chuyển assertion từ Repository sang đường Service đang dùng, giữ yêu cầu sản phẩm đã xóa không xuất hiện. Ca chỉ khác `createdAt` và ca chu trình dữ liệu hỏng chưa được kiểm thử riêng. |

## Browser E2E

| Luồng | Kết quả |
| --- | --- |
| Trang chủ và ProductCard public | **PASS.** Top-rated tải 8 card từ API thật. Điểm 4.9 với 1.000 lượt hiện đủ 5 sao và lượt đánh giá trên thẻ tên dài. Ca 1.5/2 khớp trang chi tiết. Quan sát 3.2/5, 4.5/2 và ca 0 lượt có 5 sao xám không tô vàng. |
| Xem tất cả, F5, phân trang, lọc HTX | **PASS.** URL giữ `sort=rating_desc`; trang 2 giữ sort. Lọc HTX giữ sort và kết quả đúng fixture. |
| Tìm kiếm | **FAIL.** Kết quả keyword đúng song thao tác tìm kiếm ở header làm mất rating sort (R2-03). |
| Responsive | **PASS cho thẻ** ở 320/375/768/1280 px, cả trang chủ, grid và list. **FAIL cho tràn ngang toàn trang ở 320 px** do header (R2-04). |
| Màn quản lý HTX | **PASS.** Đăng nhập fixture, mở `/htx/products`, kiểm tra 5 lựa chọn sort, chọn Cũ nhất và xem grid có fixture mà không hiện rating giả. |
| Admin ẩn/bật sản phẩm | **PASS.** Admin dùng “Tạm ẩn sản phẩm” cho fixture ID 153, reload trang chủ không còn card trong top-rated. Bật lại từ UI và reload thấy card trở lại. |
| Admin ẩn/hiện review và xóa sản phẩm | **Not Verified bằng UI.** Màn Admin review của revision chỉ thấy Xem và Xóa, chưa có hành động ẩn/hiện. PATCH ẩn/hiện qua HTTP với Admin fixture thành công, summary cập nhật đúng. Không thực hiện xóa trên browser. |
| Loading, empty, error/retry | **PASS cho empty và error/retry.** Trang báo lỗi khi backend local chưa nghe, nút Thử lại tải được 8 card sau khi backend lên. Sau khi ẩn toàn bộ review ACTIVE của fixture, trang hiển thị “Chưa có sản phẩm được cộng đồng đánh giá” và 0 card. Đã khôi phục 1.938 review fixture. Chưa đo loading skeleton bằng browser. |

## Quyết định chuyển Project Owner

Giữ TASK-013 ở **Review**. Kết quả **FAIL tại 2751674** do các điều kiện còn lại về an toàn test DB, tính nhất quán của quyền danh mục và hành vi tìm kiếm. Báo cáo đã ghi các hạng mục runtime và schema còn thiếu bằng chứng. Đây là vòng 2/2, kết thúc DEV_REVIEW và chuyển quyền quyết định cho Project Owner.
