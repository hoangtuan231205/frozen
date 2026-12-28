# Cẩm Nang Quy Chuẩn Lập Trình (Clean Code, SOLID & Kiến Trúc)

Tài liệu này tổng hợp các nguyên lý thiết kế phần mềm cốt lõi, kỹ thuật viết code sạch, Design Patterns thực chiến, kiến trúc hệ thống, quy chuẩn đặt tên và **Quy tắc cho AI (AI Spec)** (tập trung vào hệ sinh thái **Java & Spring Boot**), giúp mã nguồn gọn gàng, dễ bảo trì và nhất quán.

> **Nguyên tắc điều phối cho AI & Lập trình viên (Meta-rule):**
> Mọi con số định lượng và mẫu thiết kế trong cẩm nang này đều là **tín hiệu tham chiếu theo ngữ cảnh (heuristics)**, không phải luật cứng để áp dụng máy móc. Riêng quy ước cấu trúc package, DTO và enum dành cho dự án HTX tại Phần 5, mục 3 là **quy định bắt buộc** do Project Owner xác lập; KISS/YAGNI không phải lý do để bỏ qua quy định này. Nếu việc áp dụng một quy tắc hoặc Design Pattern làm tăng độ phức tạp mà không giải quyết vấn đề thực tế nào ở hiện tại, hãy **ưu tiên KISS và YAGNI**.

---

## Phần 1: 5 Nguyên Lý Thiết Kế SOLID

| Nguyên lý | Tên đầy đủ | Ý nghĩa cốt lõi | Áp dụng thực tế trong Spring Boot |
| :--- | :--- | :--- | :--- |
| **S** | **Single Responsibility** | Một class hoặc hàm chỉ nên có một lý do duy nhất để thay đổi. | Tách rõ `ProductService`, `ProductImageService`, `ProductExcelService` thay vì dồn hết vào 1 class. |
| **O** | **Open/Closed** | Mở để mở rộng, đóng để sửa đổi. | Dùng interface và Strategy Pattern khi nghiệp vụ có nhiều nhánh phức tạp cần mở rộng liên tục. |
| **L** | **Liskov Substitution** | Class con phải thay thế được class cha mà không làm hỏng hành vi đúng đắn của chương trình. | Các lớp triển khai interface phải giữ đúng hợp đồng (không ném `UnsupportedOperationException` bất ngờ). |
| **I** | **Interface Segregation** | Không ép class phải implement những hàm nó không dùng; nên tách thành nhiều interface nhỏ. | Tách `ReadableRepository` và `WritableRepository` thay vì một interface khổng lồ. |
| **D** | **Dependency Inversion** | Module cấp cao không nên phụ thuộc trực tiếp vào module cấp thấp; cả hai nên phụ thuộc vào abstraction. | Inject interface qua constructor (`@RequiredArgsConstructor`) thay vì dùng `new ConcreteClass()`. |

---

## Phần 2: Các Nguyên Lý Thiết Kế Bổ Trợ

| Nguyên lý | Ý nghĩa cốt lõi | Lưu ý khi áp dụng |
| :--- | :--- | :--- |
| **DRY** *(Don't Repeat Yourself)* | Mỗi quy tắc nghiệp vụ chỉ nên tồn tại ở một nơi duy nhất. | Gom các logic lặp lại (như kiểm tra quyền sở hữu, check active entity) vào một validator/helper chung. Tránh gom ép hai đoạn code chỉ giống nhau về cú pháp nhưng khác nghiệp vụ. |
| **KISS** *(Keep It Simple, Stupid)* | Ưu tiên giải pháp đơn giản, dễ hiểu hơn là code cầu kỳ. | Code tốt là code người khác đọc 5 giây hiểu ngay, không cần giải thích dài dòng. |
| **YAGNI** *(You Aren't Gonna Need It)* | Không viết trước tính năng, interface hay lớp trừu tượng cho nhu cầu "có thể sẽ cần". | Tránh over-engineering; chỉ mở rộng khi có yêu cầu thực tế. |
| **Composition over Inheritance** | Ưu tiên lắp ghép các đối tượng (*has-a*) hơn là kế thừa nhiều tầng (*is-a*). | Giúp thay đổi hành vi linh hoạt lúc chạy và tránh cây kế thừa cồng kềnh. |
| **Law of Demeter** | Một đối tượng chỉ nên giao tiếp với các đối tượng "láng giềng" trực tiếp của nó. | Tránh gọi chuỗi sâu kiểu `order.getCustomer().getAddress().getCity()`; hãy đóng gói thành `order.getShippingCity()`. |

---

## Phần 3: Clean Code & Kỹ Thuật Viết Logic Sạch

1. **Guard Clauses (Early Return):** Kiểm tra điều kiện biên hoặc lỗi rồi `return` / `throw` ngay đầu hàm để triệt tiêu các khối `if-else` lồng nhau quá sâu.

   ```java
   public void cancelOrder(Order order) {
       if (order == null) throw new IllegalArgumentException("Order is required");
       if (order.isShipped()) throw new IllegalStateException("Cannot cancel shipped order");

       order.markAsCancelled();
   }
   ```

2. **Fail-Fast:** Phát hiện và ném lỗi sớm nhất có thể (dùng `@Valid` ngay tại Controller hoặc validate ngay đầu Service), không để dữ liệu sai đi sâu vào tầng Repository/Database.

3. **Immutability (Tính bất biến):** Ưu tiên dùng `final`, Java `record` cho DTO và `List.of(...)` để tránh thay đổi dữ liệu ngoài ý muốn (side effects).

4. **Loại bỏ Magic Numbers / Magic Strings:** Thay mọi con số hoặc chuỗi cứng (như `5000`, `"ADMIN"`, MIME types) bằng `enum` hoặc hằng số `private static final` có tên rõ nghĩa.

5. **Defensive Programming với `null`:**
   * Không trả về `null` cho các hàm trả về tập hợp — hãy trả về `List.of()` hoặc `Collections.emptyList()`.
   * Chỉ dùng `Optional` làm **kiểu trả về** của hàm; không dùng `Optional` làm tham số truyền vào hay field của Entity.

6. **Tách hàm theo trách nhiệm & độ phức tạp (không chỉ đếm số dòng):**
   * Đánh giá việc tách hàm dựa trên **mức độ ôm đồm trách nhiệm** (ví dụ tên hàm chứa `And`, trộn lẫn nhiều bước nghiệp vụ khác nhau) và **độ phức tạp rẽ nhánh/lồng nhau** (`if`/`for` lồng nhiều tầng), chứ không cứng nhắc theo số dòng.
   * Một hàm 60 dòng chạy tuần tự phẳng (như map field hoặc dựng cột Excel) vẫn dễ đọc hơn một hàm 20 dòng lồng 4 tầng điều kiện.

---

## Phần 4: Design Patterns Thực Chiến trong Spring Boot

### 1. Strategy Pattern (Mẫu Chiến lược)

* **Là gì:** Đóng gói từng thuật toán hoặc cách xử lý khác nhau của *cùng một hành động* vào các class riêng biệt triển khai chung một `interface`, cho phép chọn và hoán đổi cách xử lý lúc chạy (runtime).
* **Để làm gì:** Xóa bỏ các khối `if-else` / `switch-case` phình to theo thời gian và đảm bảo nguyên lý Open/Closed (OCP) — thêm phương án mới chỉ cần tạo class mới, không sửa code cũ.
* **Trường hợp thường dùng:** Gửi thông báo đa kênh (`Email`, `Push`, `In-App`), đổi nơi lưu trữ file (`Local`, `AWS S3`, `Cloudinary`), xử lý nhiều cổng thanh toán (`VNPay`, `MoMo`, `COD`), tính phí vận chuyển theo đối tác, xuất báo cáo nhiều định dạng (`Excel`, `PDF`, `CSV`).
* **Không nên dùng khi:** Chỉ có ít nhánh xử lý đơn giản, cố định, không cần inject dependency riêng và ít có khả năng mở rộng — khi đó `switch` expression theo Enum trong Java 17+ gọn và an toàn hơn.

> **Quy tắc cho AI (AI Spec):**
> 1. **Chỉ áp dụng** khi thực sự có nhiều chiến lược nghiệp vụ phức tạp, cần dependency riêng biệt hoặc có xu hướng mở rộng trong tương lai. Với các nhánh đơn giản, cố định, ưu tiên `switch` expression của Java 17+.
> 2. Khi áp dụng Strategy: tạo `interface` chung (gồm hàm định danh `getType()` và hàm thực thi), mỗi biến thể là một `@Component` riêng.
> 3. Class điều phối (Service/Context) inject `List<XxxStrategy>` qua constructor, chuyển thành `Map<EnumType, XxxStrategy>` để tra cứu độ phức tạp $O(1)$.

```java
// 1. Interface chung
public interface PaymentStrategy {
    PaymentMethod getSupportedMethod();
    void pay(BigDecimal amount);
}

// 2. Concrete Strategy (gắn @Component để Spring tự quản lý)
@Component
public class VnpayPaymentStrategy implements PaymentStrategy {
    @Override
    public PaymentMethod getSupportedMethod() { return PaymentMethod.VNPAY; }

    @Override
    public void pay(BigDecimal amount) { /* Xử lý VNPay */ }
}

// 3. Context tự động ánh xạ qua Spring Dependency Injection
@Service
public class PaymentService {
    private final Map<PaymentMethod, PaymentStrategy> strategies;

    public PaymentService(List<PaymentStrategy> strategyList) {
        this.strategies = strategyList.stream()
                .collect(Collectors.toMap(PaymentStrategy::getSupportedMethod, Function.identity()));
    }

    public void processPayment(PaymentMethod method, BigDecimal amount) {
        PaymentStrategy strategy = strategies.get(method);
        if (strategy == null) {
            throw new IllegalArgumentException("Unsupported payment method: " + method);
        }
        strategy.pay(amount);
    }
}
```

### 2. Builder Pattern (Mẫu Xây dựng)

* **Là gì:** Tách quá trình khởi tạo một đối tượng phức tạp ra khỏi chính class của nó, cho phép gán từng thuộc tính theo chuỗi nối tiếp dễ đọc (`Product.builder().name(...).price(...).build()`) thay vì gọi constructor dài.
* **Để làm gì:** Tránh nhầm lẫn thứ tự tham số (đặc biệt khi nhiều trường cùng kiểu `String`/`Integer`), loại bỏ nhiều constructor nạp chồng, và dễ tạo đối tượng bất biến (immutable).
* **Trường hợp thường dùng:** Khởi tạo Entity hoặc DTO có nhiều trường tùy chọn (nullable) hoặc nhiều trường cùng kiểu đứng cạnh nhau (như `Product`, `ProductImage`, `ProductImportResponse`), cấu hình kết nối, hoặc tạo dữ liệu giả lập khi viết Unit Test.
* **Không nên dùng khi:** DTO phẳng, bất biến và hầu hết các trường đều bắt buộc — khi đó dùng **Java `record`** đơn giản và gọn hơn nhiều.

> **Quy tắc cho AI (AI Spec):**
> 1. Với DTO phẳng, bất biến và ít trường tùy chọn, ưu tiên dùng **Java `record`** nếu đơn giản và dễ đọc hơn.
> 2. Ưu tiên `@Builder` của Lombok (kèm `@Builder.Default` cho các giá trị khởi tạo mặc định) khi đối tượng có nhiều thuộc tính tùy chọn, hoặc có nhiều thuộc tính cùng kiểu dễ truyền nhầm thứ tự.
> 3. Tránh tạo constructor `public` dài nhiều tham số cùng kiểu để gọi trực tiếp từ code nghiệp vụ.

### 3. Factory Pattern (Mẫu Nhà máy)

* **Là gì:** Đóng gói toàn bộ logic quyết định *tạo ra class con nào* và *thiết lập trạng thái ban đầu ra sao* vào một class hoặc phương thức chuyên biệt, thay vì để code nghiệp vụ tự gọi `new ConcreteClass(...)` rải rác khắp nơi.
* **Để làm gì:** Giảm sự phụ thuộc trực tiếp của tầng nghiệp vụ vào các class cụ thể, đồng thời gom logic khởi tạo phức tạp (ánh xạ dữ liệu, gán giá trị mặc định, chọn subclass) về một mối duy nhất (tuân thủ DRY).
* **Trường hợp thường dùng:** Chuyển đổi từ Entity sang DTO bằng Static Factory Method (như `ProductResponse.fromEntity(...)`), khởi tạo đối tượng parser theo đuôi file (`.xlsx`, `.csv`), hoặc tạo các loại thông báo/chứng từ có cấu trúc khác nhau theo loại sự kiện.
* **Phân biệt nhanh với Strategy:** Factory trả lời câu hỏi **"Tạo ra đối tượng nào?"** (tạo xong trả về object), còn Strategy trả lời câu hỏi **"Thực hiện hành động này theo cách nào?"** (thực thi trực tiếp hành vi).

> **Quy tắc cho AI (AI Spec):**
> 1. Với chuyển đổi đơn giản giữa Entity và DTO, viết Static Factory Method có tên rõ ngữ nghĩa (`fromEntity()`, `of()`, `createDefault()`).
> 2. Khi việc khởi tạo cần điều kiện rẽ nhánh hoặc cần dùng các Spring Bean khác để dựng đối tượng, tạo class `XxxFactory` gắn `@Component`.
> 3. Tránh lặp lại các đoạn khởi tạo phức tạp kèm `new` và logic gán mặc định giống nhau ở nhiều Service khác nhau.

### 4. Observer / Event-Driven Pattern (Mẫu Quan sát / Hướng sự kiện)

* **Là gì:** Cơ chế giao tiếp một-nhiều giữa **Publisher** (bên phát sự kiện) và **Subscriber/Listener** (bên lắng nghe). Khi một việc quan trọng xảy ra, Publisher chỉ thông báo "việc X vừa xong" mà không cần biết có bao nhiêu module đang nghe và chúng sẽ làm gì.
* **Để làm gì:** Cắt đứt phụ thuộc chéo giữa các module nghiệp vụ, giữ hàm xử lý chính gọn nhẹ và phản hồi nhanh, đồng thời dễ dàng thêm tác vụ phụ mới mà không phải sửa code luồng chính.
* **Trường hợp thường dùng:** Có đánh giá mới trong `reviews` thì đẩy thông báo sang `notifications`; sau khi tạo/cập nhật sản phẩm thì ghi audit log, xóa cache hoặc gửi email xác nhận; sau khi xóa bản ghi DB thì dọn file vật lý liên quan.
* **Không nên dùng khi:** Kết quả của bước sau quyết định trực tiếp việc bước trước có thành công hay phải rollback (ví dụ: kiểm tra và trừ tồn kho khi đặt hàng phải gọi đồng bộ trực tiếp).

> **Quy tắc cho AI (AI Spec):**
> 1. Định nghĩa sự kiện bằng Java `record` bất biến, đặt tên ở thì quá khứ (ví dụ `ReviewCreatedEvent`, `ProductDeletedEvent`), chỉ truyền dữ liệu cần thiết (ưu tiên ID và thông tin cơ bản, tránh truyền cả Hibernate Entity đang gắn Session).
> 2. Luồng chính phát sự kiện qua `ApplicationEventPublisher.publishEvent(...)`, tránh inject trực tiếp Service của module phụ vào module chính cho các tác vụ phụ (side effects).
> 3. **Phân loại mức độ quan trọng của Listener:**
>    * *Tác vụ phụ chấp nhận rủi ro nhỏ* (xóa cache, cập nhật bộ đếm phụ, dọn file tạm): dùng `@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)` (kèm `@Transactional(propagation = Propagation.REQUIRES_NEW)` nếu listener có ghi DB riêng).
>    * *Thông báo / sự kiện quan trọng không được phép mất khi ứng dụng crash sau commit* (email đơn hàng, thông báo giao dịch, đồng bộ thanh toán): cần cơ chế đảm bảo độ tin cậy như **Transactional Outbox Pattern** (lưu bản ghi sự kiện/thông báo vào bảng DB trong *cùng transaction gốc*, sau đó worker/scheduler đọc ra xử lý kèm cơ chế retry).

### 5. Proxy / Decorator Pattern (Mẫu Đại diện & Mẫu Trang trí)

* **Là gì:** Cả hai đều bọc đối tượng gốc bằng một lớp vỏ có cùng interface để chặn lời gọi hàm và chèn thêm xử lý trước/sau khi gọi đối tượng gốc, nhưng khác mục đích:
  * **Proxy:** Kiểm soát truy cập hoặc bổ sung cơ chế hạ tầng (quản lý transaction, cache, phân quyền, giới hạn tần suất, lazy loading). Người gọi thường không cần biết lớp Proxy tồn tại.
  * **Decorator:** Lắp ghép, cộng dồn nhiều lớp hành vi nghiệp vụ lên nhau linh hoạt (ví dụ: giá gốc → bọc lớp giảm giá thành viên → bọc lớp voucher → bọc lớp thuế VAT).
* **Để làm gì:** Tách sạch các mối quan tâm cắt ngang (cross-cutting concerns như log, đo thời gian chạy, bảo mật, retry, cache) ra khỏi code nghiệp vụ; hoặc kết hợp nhiều biến thể hành vi mà không phải tạo ra hàng chục class kế thừa.
* **Trường hợp thường dùng:** Trong Spring Boot, `@Transactional`, `@Cacheable`, `@Async`, `@PreAuthorize` và Spring AOP vận hành dựa trên Proxy. Decorator phù hợp cho chuỗi biến đổi dữ liệu nhiều bước (lọc HTML → nén ảnh → đóng dấu bản quyền) hoặc bài toán tính giá nhiều tầng.

> **Quy tắc cho AI (AI Spec):**
> 1. Với yêu cầu hạ tầng lặp lại ở nhiều hàm (logging, đo hiệu năng, audit, retry, caching), dùng Spring AOP (`@Aspect`) hoặc annotation chuẩn của Spring thay vì viết lặp vào thân Service.
> 2. **CẢNH BÁO BẪY PROXY:** Tuyệt đối **KHÔNG ĐƯỢC** tự gọi một hàm có `@Transactional`, `@Cacheable`, hay `@Async` từ một hàm khác trong *cùng một class* (`this.myMethod()`), vì lời gọi nội bộ sẽ đi vòng qua Spring Proxy khiến annotation mất tác dụng. Nếu cần, hãy tách hàm đó sang một Bean/Service khác.
> 3. Khi triển khai Decorator cho nghiệp vụ, tạo các class cùng implement một interface và truyền chính interface đó vào qua constructor để bọc nối tiếp nhau.

---

## Phần 5: Clean Architecture & Cấu Trúc Dự Án Spring Boot

### 1. Nguyên tắc cốt lõi (Dependency Rule)

Mọi mũi tên phụ thuộc đều hướng **từ ngoài vào trong**. Lõi nghiệp vụ (Entities, Use Cases) không bao giờ phụ thuộc vào framework, database hay giao diện.

| Tầng (từ trong ra ngoài) | Vai trò chính | Ánh xạ trong Java / Spring Boot |
| :--- | :--- | :--- |
| **1. Entities** | Đối tượng và quy tắc nghiệp vụ cốt lõi nhất. | Pure Java class (POJO), không phụ thuộc JPA/Spring. |
| **2. Use Cases** | Luồng nghiệp vụ cụ thể của ứng dụng. | `UseCase` / `Interactor` + `Input/Output Port` (interface). |
| **3. Interface Adapters** | Chuyển đổi dữ liệu giữa lõi và bên ngoài. | `@RestController`, Request/Response DTO, Mapper, Persistence Adapter. |
| **4. Frameworks & Drivers** | Công cụ, thư viện, hạ tầng bên ngoài. | Spring Boot, Spring Data JPA, PostgreSQL, Redis. |

### 2. Lựa chọn thực tế cho dự án Spring Boot

* **Hệ thống nghiệp vụ rất phức tạp, vòng đời dài:** Áp dụng đầy đủ Clean Architecture / Hexagonal Architecture.
* **Dự án CRUD vừa và lớn (Khuyên dùng):** Dùng **Package-by-Feature** kết hợp **Layered Architecture** bên trong từng tính năng, đồng thời mượn 2 nguyên tắc của Clean Architecture: tách bạch hoàn toàn `Entity` với `DTO` (`request`/`response`) và đặt interface khi giao tiếp với hệ thống bên ngoài.

### 3. Cấu trúc package bắt buộc của Backend HTX (AI Spec)

**Phạm vi:** `task/src/main/java/com/example/task/`. Dự án sử dụng Modular Monolith, tổ chức theo feature (Package-by-Feature) và phân lớp bên trong từng module. Lấy module `categories` làm mẫu chuẩn. Đây là quy ước của dự án, không phải đề xuất chuyển đổi sang Clean Architecture đầy đủ hoặc microservices.

```text
task/src/main/java/com/example/task/
├── enums/                  # Package enum tập trung hiện có của dự án
├── categories/             # Mẫu tổ chức module
│   ├── controller/
│   ├── dto/
│   │   ├── request/
│   │   └── response/
│   ├── entity/
│   ├── repository/
│   ├── service/
│   └── util/
├── users/                  # Module khác áp dụng cùng quy ước
│   ├── controller/
│   ├── dto/
│   │   ├── request/
│   │   └── response/
│   ├── entity/
│   ├── repository/
│   └── service/
└── ...                     # Các module nghiệp vụ và hạ tầng hiện có
```

Cây `categories` là mẫu theo cấu trúc hiện có; cây `users` là minh họa cấu trúc mục tiêu, không phải bản kiểm kê toàn bộ source code. Chỉ tạo package khi thực sự có thành phần cần đặt vào đó. Giữ nguyên tên module hiện hành (ví dụ `categories`, `users`, `order`, `cart`, `dispute`), không đổi tên để ép đồng nhất số ít/số nhiều.

| Package | Trách nhiệm | Quy tắc |
| :--- | :--- | :--- |
| `controller/` | Tiếp nhận HTTP, validate đầu vào, gọi Service, trả response. | Không đặt logic nghiệp vụ hoặc truy vấn DB trực tiếp. |
| `dto/request/` | Dữ liệu đầu vào API: tạo, sửa, xác minh, lọc, command từ client. | Mỗi DTO độc lập một file; tên rõ mục đích, hậu tố `Request`. |
| `dto/response/` | Dữ liệu trả về API, bao gồm DTO con dùng trong response. | Mỗi DTO độc lập một file; ưu tiên hậu tố `Response`, giữ tên đặc thù nếu có lý do tương thích. Không trả trực tiếp Entity thay DTO. |
| `entity/` | JPA Entity và mapping dữ liệu của module. | Không đặt DTO API trong package này. |
| `repository/` | Truy cập dữ liệu, query, projection phục vụ persistence. | Không chứa nghiệp vụ hoặc response HTTP. |
| `service/` | Nghiệp vụ, transaction, điều phối và kiểm tra quyền theo nghiệp vụ. | Không chứa HTTP handler; không gom các trách nhiệm không liên quan. |
| `util/` | Hàm trợ giúp thuần, có phạm vi sử dụng trong module. | Không biến thành nơi chứa code không rõ trách nhiệm. |
| `enums/` (cấp gốc) | Các kiểu enum nghiệp vụ độc lập. | Dùng `com.example.task.enums`; mỗi enum độc lập một file. Không tạo `enums/` riêng cho module mới, không đặt enum nghiệp vụ trực tiếp trong DTO. |

Các package chuyên biệt như `validator/`, `mapper/`, `event/`, `listener/`, `strategy/`, `factory/` hoặc package hạ tầng hiện có được sử dụng khi có trách nhiệm thực tế và nhất quán với source. Không tạo thư mục rỗng, không ép mọi module phải có đủ các package mẫu, không tự di chuyển các thành phần không thuộc task.

#### 3.1. Quy tắc DTO bắt buộc

1. **Tách Request và Response**: mọi DTO giao tiếp API phải nằm trong `<module>.dto.request` hoặc `<module>.dto.response`, kể cả DTO của các API mới và DTO được chuyển đổi từ code cũ. Không đặt file Java DTO API trực tiếp dưới `<module>/dto/`.
2. **Mỗi DTO API độc lập một file Java**: tên file khớp tên top-level class/record; không tạo file tổng hợp `PasswordResetDtos.java`, `EmailVerificationDtos.java`, `OrderDtos.java`, `CartDtos.java`, `DisputeDtos.java` hay `*Dtos.java` chứa nhiều request/response class hoặc record lồng nhau. Tách theo mục đích sử dụng thực tế, không tạo DTO trùng nội dung máy móc.
3. **Tên và kiểu**: dùng `PascalCase`, `XxxRequest` cho đầu vào, `XxxResponse` cho đầu ra; ưu tiên `record` đối với DTO bất biến đơn giản khi viết mới. Với refactor cấu trúc, giữ nguyên class/record, tên kiểu hiện có nếu đã phù hợp, annotation, constructor, Lombok, mặc định, validation và hành vi Jackson. Không chuyển class sang record chỉ vì đang di chuyển file.
4. **DTO con và kiểu dùng chung**: phân loại theo hướng dữ liệu API; DTO con chuyên dùng cho request/response đặt cùng package tương ứng. Nếu một kiểu đang được dùng ở cả hai hướng hoặc có nhiệm vụ nội bộ khác (projection, event, mail payload, helper), phải kiểm tra caller và quyết định theo trách nhiệm; không phân loại máy móc, không tự tạo thêm `dto/common` để né quy ước. Nếu cần ngoại lệ cấu trúc, trình Project Owner phê duyệt.
5. **Giữ hợp đồng API**: khi tách DTO, cập nhật `package`, `import`, tham chiếu nested type, test, mapper, cấu hình và các tham chiếu tên lớp cần thiết (ví dụ JPQL constructor expression hoặc Jackson type metadata nếu có). Không đổi endpoint, JSON field, kiểu dữ liệu, validation, HTTP status, phân quyền, logic nghiệp vụ hoặc schema database chỉ để chuẩn hóa package. Kiểm tra các kiểu lồng nhau thực sự có tác động đến serialization trước khi chuyển đổi.
6. **Enum**: enum nghiệp vụ mới nằm trong package `enums/` cấp gốc đã có. Giữ nguyên enum hiện hữu, tên hằng số, giá trị serialize/persist và cách mapping; không di chuyển hàng loạt enum ngoài phạm vi chuẩn hóa DTO. Không đổi các giá trị legacy để sửa chính tả.

Ví dụ minh họa (tên DTO dưới đây là tên gợi ý, không phải danh sách class thực tế):

```text
users/dto/
├── request/
│   ├── RequestPasswordResetOtpRequest.java
│   ├── VerifyPasswordResetOtpRequest.java
│   ├── ResetPasswordRequest.java
│   └── VerifyEmailOtpRequest.java
└── response/
    ├── PasswordResetOtpResponse.java
    ├── VerifyPasswordResetOtpResponse.java
    └── EmailVerificationResponse.java
```
#### 3.2. Quy tắc phân chia trách nhiệm giữa Controller, Service và Repository (BẮT BUỘC)
1. Controller — Thin Controller

Controller chỉ chịu trách nhiệm:

Tiếp nhận HTTP Request.

Ánh xạ endpoint.

Binding Request DTO, RequestParam và PathVariable.

Validation dữ liệu đầu vào bằng annotation phù hợp.

Lấy danh tính người dùng từ SecurityContext.

Gọi Service.

Trả HTTP Response và status code.

Không đặt trong Controller:

Logic nghiệp vụ.

Tính toán dữ liệu nghiệp vụ.

Phân nhánh để lựa chọn truy vấn Repository hoặc chiến lược nghiệp vụ.

Xử lý transaction.

Truy cập Repository trực tiếp.

Kiểm tra điều kiện nghiệp vụ phức tạp.

Logic chuẩn hóa và xây dựng phân trang bị lặp lại giữa các endpoint.

Logic tổng hợp, sắp xếp hoặc lọc dữ liệu nghiệp vụ.

Controller được phép xử lý các vấn đề thuộc giao thức HTTP, nhưng không được đảm nhiệm trách nhiệm của Service.

2. Service — Business Logic Layer

Service chịu trách nhiệm:

Điều phối và xử lý nghiệp vụ.

Kiểm tra điều kiện nghiệp vụ.

Kiểm tra quyền sở hữu tài nguyên.

Chuẩn hóa tham số truy vấn và phân trang.

Lựa chọn phương thức truy vấn phù hợp.

Quản lý transaction.

Gọi Repository và các thành phần hỗ trợ.

Tổng hợp và chuyển đổi dữ liệu sang Response DTO.

Không đưa HTTP ResponseEntity, Servlet Request hoặc logic giao diện vào Service nếu không có yêu cầu kỹ thuật đặc biệt.

3. Repository — Data Access Layer

Repository chỉ chịu trách nhiệm truy cập dữ liệu:

CRUD.

SQL, JPQL và derived query.

JOIN, GROUP BY, HAVING.

Aggregate query.

Filtering, sorting và pagination tại Database.

Không đưa logic điều phối nghiệp vụ vào Repository.

4. Util và Validator

Logic hỗ trợ thuần túy có khả năng tái sử dụng nên đặt trong util hoặc validator phù hợp.

Không tạo Utility class để chứa toàn bộ nghiệp vụ thay cho Service.

5. Quy tắc dành cho AI

Ưu tiên Thin Controller và Service có trách nhiệm rõ ràng.

Không lấy code cũ sai cấu trúc làm tiêu chuẩn triển khai mới.

Không lặp lại logic phân trang, validation hoặc xử lý nghiệp vụ giữa các Controller.

Không áp dụng quy tắc máy móc bằng cách di chuyển mọi dòng code từ Controller sang Service.

Phân loại code theo trách nhiệm thực tế, không chỉ dựa vào số dòng hoặc sự xuất hiện của if-else.

Bắt buộc kiểm tra quy tắc phân tầng trước khi commit.
#### 3.3. Quy tắc thực thi và nghiệm thu cho AI

- Trước khi viết DTO, kiểm tra cấu trúc module và các DTO hiện có; ưu tiên tái sử dụng kiểu đúng mục đích. Việc tồn tại code cũ sai chuẩn không cho phép tiếp tục tạo file sai chuẩn.
- Khi nhận task chuẩn hóa DTO, kiểm kê các package `dto/` trong toàn bộ Backend, phân loại theo caller thực tế, lập danh sách nguồn → đích, kiểm tra `Locked Scope` và cập nhật phạm vi được duyệt trước khi sửa. Chỉ mở file trực tiếp liên quan và nơi tham chiếu; không audit lại nghiệp vụ toàn hệ thống.
- Refactor theo từng module, cập nhật mọi tham chiếu liên quan, xóa file gom cũ chỉ sau khi đã chuyển đầy đủ thành phần và không còn tham chiếu. Không giữ wrapper cũ chỉ để che lỗi biên dịch; nếu wrapper là hợp đồng tương thích bắt buộc, báo Project Owner.
- Kiểm tra lại cây package, package declaration khớp đường dẫn, một DTO API độc lập mỗi file, không còn DTO API đặt trực tiếp tại `dto/`, không còn DTO tổng hợp request/response. Báo cáo các kiểu không phải DTO API và ngoại lệ được phê duyệt, nếu có.
- Chạy compile, toàn bộ Backend unit/integration regression tests; xác minh các API bị di chuyển DTO vẫn giữ nguyên hợp đồng JSON/validation. Nếu không thể chạy, ghi `Not Verified` hoặc `Blocked`; không tự tuyên bố đạt. Không xóa hoặc giảm assertion để đạt build thành công.
- Thực hiện theo `AGENTS.md`, `AI_ROLES.md`, `TASKS.md`; không sửa revision đã đóng băng, không tự merge/push/deploy, không thay đổi database thật. Các thay đổi ngoài phạm vi phải được Project Owner duyệt.

---

## Phần 6: Quy Chuẩn Đặt Tên (Java & Spring Boot)

### 1. Đặt tên Class, Interface & DTO (`PascalCase`)

* **Entity:** Danh từ số ít (`Product`, `OrderItem`, `Review`).
* **Repository / Service / Controller / Config / Exception / Mapper:** Gắn hậu tố rõ vai trò (`ProductRepository`, `ProductService`, `ProductController`, `SecurityConfig`, `ResourceNotFoundException`, `ProductMapper`).
* **DTO:** Tách riêng đầu vào và đầu ra, không dùng chung một `ProductDTO`. Tuân thủ cấu trúc và quy tắc một DTO API độc lập mỗi file tại Phần 5, mục 3:
  * Request: `CreateProductRequest`, `UpdateProductRequest`, `ProductFilterRequest`.
  * Response: `ProductResponse`, `ProductDetailResponse`, `ProductSummaryResponse`.

### 2. Đặt tên Hàm (`camelCase`, bắt đầu bằng động từ)

* **Boolean:** Dùng tiền tố khẳng định `is`, `has`, `can`, `should` (`isValid()`, `hasPermission()`).
* **Service:** Nhất quán từ vựng (`create...`, `get...ById` ném lỗi nếu không thấy, `find...` trả về `Optional`, `update...`, `delete...`).
* **Spring Data JPA Repository:**
  * Derived Query chỉ nên có **tối đa 2–3 điều kiện** (`findByEmail`, `existsBySku`).
  * Nếu nhiều hơn 3 điều kiện, chuyển sang `@Query` (JPQL) và đặt tên theo **ngữ nghĩa nghiệp vụ** (ví dụ: `existsActiveRootReview(...)` thay vì `existsByProductIdAndUserIdAndParentIsNullAndRatingIsNotNullAndStatusNot(...)`), hoặc dùng `JpaSpecificationExecutor` cho bộ lọc động.

### 3. Đặt tên RESTful API Endpoint (`kebab-case`, chữ thường, danh từ số nhiều)

* `GET /api/v1/products` — Lấy danh sách (hỗ trợ `?page=0&size=10&sort=price,asc`).
* `GET /api/v1/products/{id}` — Lấy chi tiết.
* `POST /api/v1/products` — Tạo mới (trả về `201 Created`).
* `PUT /api/v1/products/{id}` — Cập nhật toàn bộ.
* `PATCH /api/v1/products/{id}/status` — Cập nhật một phần.
* `DELETE /api/v1/products/{id}` — Xóa (trả về `204 No Content` hoặc `ApiResponse` thống nhất).
* Sub-resource (tối đa 2 cấp): `GET /api/v1/products/{productId}/images`.

---

## Phần 7: Kỹ Thuật Backend Nâng Cao, Chất Lượng & Bảo Mật API

### 1. Idempotency (Tính lũy đẳng)

* **Là gì:** Tính chất đảm bảo một API hoặc thao tác dù được gọi 1 lần hay lặp lại nhiều lần với cùng dữ liệu đầu vào đều tạo ra **đúng một trạng thái cuối cùng** trong hệ thống, không gây tác dụng phụ nhân đôi.
* **Để làm gì:** Chống lỗi tạo trùng đơn hàng hoặc trừ tiền 2 lần khi người dùng bấm đúp nút gửi, mạng yếu làm app tự retry, hoặc hệ thống bên thứ ba bắn trùng webhook.
* **Trường hợp thường dùng:** Các API `POST` tạo giao dịch quan trọng (đặt hàng, thanh toán, trừ tồn kho, hoàn tiền), webhook nhận kết quả thanh toán, và các thao tác `PUT` / `DELETE`.

> **Quy tắc cho AI (AI Spec):**
> 1. Mọi API `GET`, `PUT`, `DELETE` phải đảm bảo gọi nhiều lần không sinh dữ liệu trùng.
> 2. Với API `POST` nhạy cảm (tạo đơn, thanh toán), yêu cầu client gửi header `Idempotency-Key` (UUID). Kiểm tra key trong Redis (`SETNX`) hoặc bảng `idempotency_keys` (có `UNIQUE` constraint): đã hoàn tất → trả response cũ; đang xử lý → trả `409 Conflict`; mới → lưu `PROCESSING`, chạy nghiệp vụ trong transaction, rồi cập nhật `COMPLETED` kèm response.
> 3. Luôn đặt `UNIQUE` constraint ở tầng Database cho các khóa nghiệp vụ tự nhiên (ví dụ `sku`, `(product_id, user_id)` cho review gốc, `order_code`) làm lớp bảo vệ cuối cùng chống race condition.

### 2. TDD (Test-Driven Development — Phát triển hướng kiểm thử)

* **Là gì:** Phương pháp lập trình viết **test trước, code chức năng sau** theo vòng lặp 3 bước: **Red** (viết test mô tả yêu cầu → fail) → **Green** (viết code tối thiểu để pass) → **Refactor** (làm sạch code trong khi vẫn giữ test xanh).
* **Để làm gì:** Ép code được thiết kế tách bạch, dễ kiểm thử ngay từ đầu; bắt sớm lỗi điều kiện biên tinh vi (như nhầm `<` với `<=`); tạo lưới an toàn giúp tự tin refactor.
* **Trường hợp thường dùng:** Các hàm chứa logic tính toán/nghiệp vụ phức tạp (validate dữ liệu, tính giá/chiết khấu, phân quyền sở hữu, thuật toán chấm điểm, parse file Excel). Không cần ép TDD cho DTO thuần hay cấu hình đơn giản.

> **Quy tắc cho AI (AI Spec):**
> 1. Khi được yêu cầu áp dụng TDD cho một tính năng, **BẮT BUỘC viết file Unit Test trước** khi viết code triển khai.
> 2. Sử dụng JUnit 5 + Mockito với `@ExtendWith(MockitoExtension.class)` cho Unit Test tầng Service (**KHÔNG** dùng `@SpringBootTest` vì làm chậm thời gian chạy test).
> 3. Mỗi phương thức nghiệp vụ phải có tối thiểu 3 nhóm test case: **Happy Path** (luồng thành công), **Boundary/Edge Cases** (`null`, rỗng, `0`, đúng ngưỡng min/max), và **Error Cases** (ném đúng loại exception như `IllegalArgumentException`, `SecurityException`, `NoSuchElementException`).
> 4. Đặt tên hàm test theo chuẩn `methodName_whenCondition_shouldExpectedResult` và chia thân hàm rõ 3 phần `// Arrange`, `// Act`, `// Assert`.

### 3. Tách biệt Command và Query (CQS / CQRS)

* **Là gì:**
  * **CQS (cấp độ hàm):** Mỗi hàm chỉ làm đúng 1 vai trò: hoặc là **Command** (thay đổi trạng thái dữ liệu), hoặc là **Query** (chỉ đọc và trả về dữ liệu, không làm biến đổi trạng thái hệ thống).
  * **CQRS (cấp độ kiến trúc/class):** Tách hẳn mô hình và luồng xử lý giữa Đọc (`XxxQueryService`, dùng DTO/Projection tối ưu cho giao diện) và Ghi (`XxxCommandService`, tập trung vào luật nghiệp vụ, phân quyền và transaction).
* **Để làm gì:** Giúp code dễ đoán (hàm đọc 100% không tạo side effect), đồng thời tối ưu độc lập hai chiều: chiều Đọc chạy nhanh bằng SQL Projection nhẹ; chiều Ghi tập trung toàn lực cho tính toàn vẹn dữ liệu.
* **Trường hợp thường dùng:** Áp dụng **CQS** cho mọi hàm trong dự án; cân nhắc **CQRS nhẹ (chung 1 DB)** khi mô hình Đọc và Ghi thực sự phân kỳ về cấu trúc dữ liệu hoặc yêu cầu hiệu năng.

> **Quy tắc cho AI (AI Spec):**
> 1. **Cấp độ hàm (CQS):** Áp dụng `@Transactional(readOnly = true)` phù hợp tại các hàm đọc thuộc **tầng Service truy cập Database** (tắt Hibernate dirty checking, tránh `LazyInitializationException`), và đảm bảo không thay đổi trạng thái Entity hay gọi `save`/`delete`. **KHÔNG** ép đặt `@Transactional` lên các hàm Utility/Helper xử lý thuần bộ nhớ, và tránh bọc `@Transactional` lên hàm có gọi HTTP API bên ngoài hoặc xử lý file nặng.
> 2. **Cấp độ class (CQRS nhẹ cho Spring Boot):** Xem độ dài Service (ví dụ ~350 dòng) chỉ là **dấu hiệu tham khảo**, không phải điều kiện bắt buộc tách CQRS. Trước tiên hãy tách theo nhóm trách nhiệm rõ ràng (validator, xử lý file/ảnh...); chỉ tách `XxxQueryService` và `XxxCommandService` khi mô hình Đọc và Ghi thực sự khác biệt lớn về truy vấn/hiệu năng.
> 3. **KHÔNG ĐƯỢC** tách sang 2 cơ sở dữ liệu vật lý riêng biệt (Eventual Consistency) trừ khi có yêu cầu rõ ràng về tải đọc cực lớn.

### 4. Hiệu năng & Bảo mật API cốt lõi

* **Tránh lỗi N+1 khi truy vấn:** Khi phân trang kèm dữ liệu con (như danh sách ảnh của từng sản phẩm), gom danh sách ID rồi truy vấn 1 lần bằng `IN (...)` và map vào `HashMap`, hoặc dùng `@EntityGraph` / `JOIN FETCH`.
* **Xử lý tác vụ ngoài DB an toàn theo Transaction:** Khi cần xóa file vật lý hoặc chạy tác vụ phụ sau khi lưu DB, dùng `TransactionSynchronizationManager` (`afterCommit()`) hoặc `@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)`. Với tác vụ quan trọng không được phép mất, áp dụng **Transactional Outbox Pattern**.
* **Bảo mật API cơ bản:**
  * Không tin tưởng `userId` / `currentUserId` truyền từ client (`@RequestParam` / `@RequestBody`) — luôn lấy danh tính người dùng từ `SecurityContextHolder` / `@AuthenticationPrincipal` khi đã tích hợp Spring Security.
  * Kiểm soát tham số `sortBy` bằng **whitelist** (ví dụ `Set.of("createdAt", "price", "name")`) trước khi truyền vào `Sort.by(sortBy)` để tránh lỗi `500`.
  * Kiểm tra chặt quyền sở hữu ở mọi thao tác ghi (`update`, `updateStatus`, `delete`), không bỏ sót khi tham số `actorId` bị `null`.

---

## Phần 8: Checklist Tự Review Code Trước Khi Commit

* [ ] **Cấu trúc package HTX (bắt buộc):** Module theo mẫu `categories`; DTO API nằm trong `dto/request/` hoặc `dto/response/`, mỗi DTO độc lập một file; không còn file gom request/response hoặc DTO API trực tiếp tại `dto/`; enum nghiệp vụ mới nằm ở package `enums/` cấp gốc; package declaration và import chính xác?
* [ ] **Đặt tên:** Tên class, biến, hàm có rõ nghĩa, không viết tắt khó hiểu và đúng chuẩn `PascalCase` / `camelCase` không?
* [ ] **Trách nhiệm & Độ phức tạp (SRP):** Có hàm nào ôm đồm nhiều việc hoặc lồng điều kiện quá sâu không? Có Service nào đụng trực tiếp vào Repository của Service khác không?
* [ ] **DRY & Magic Values:** Có đoạn logic nào (như check quyền, check active) bị lặp lại ở nhiều nơi không? Đã thay hết số/chuỗi cứng bằng hằng số hoặc `enum` chưa?
* [ ] **Điều kiện biên & Validation:** Đã kiểm tra kỹ dấu `<` vs `<=`, các trường hợp `null`/rỗng và gắn `@Valid` ở Controller chưa?
* [ ] **Design Patterns & KISS/YAGNI:** Mẫu thiết kế áp dụng có thực sự cần thiết không (tránh over-engineering)? Có lỗi tự gọi `this.method()` làm mất tác dụng `@Transactional` / `@Cacheable` không?
* [ ] **Bảo mật, Transaction & Hiệu năng:** Đã check quyền ở mọi API ghi, whitelist `sortBy`, đặt `@Transactional(readOnly = true)` đúng chỗ (tầng Service đọc DB, không giữ connection khi gọi HTTP/xử lý file nặng), tránh lỗi N+1 và có cơ chế đảm bảo độ tin cậy cho thông báo quan trọng chưa?
* [ ] **Chuẩn REST:** HTTP Status Code (`200`, `201`, `204`) và cấu trúc response đã thống nhất giữa các Controller chưa?
* [ ] **Thin Controller:** Controller có giữ mỏng, chỉ làm nhiệm vụ nhận/bind/validate HTTP request và ủy quyền sang Service, không chứa nhánh rẽ nghiệp vụ hay điều phối nhiều Service không?
* [ ] **Không chọn query tại Controller:** Controller có tránh tự quyết định gọi query/method Repository khác nhau theo tham số nghiệp vụ (như `sortBy`, trạng thái) thay vì để Service điều phối không?
* [ ] **Không lặp logic phân trang/sắp xếp ở Controller:** Logic normalize `page`/`size`, whitelist `sortBy`/`sortDir` và tạo `Pageable` đã tập trung tại Service thay vì lặp lại trên nhiều endpoint Controller chưa?
* [ ] **Service không phụ thuộc HTTP:** Service có tách biệt khỏi `HttpServletRequest`/`ResponseEntity`/annotation HTTP, giữ trọn vẹn quy tắc nghiệp vụ và kiểm tra quyền/trạng thái không?
* [ ] **Repository thuần truy vấn:** Repository có chỉ thực hiện truy vấn/tổng hợp dữ liệu, không chứa luồng nghiệp vụ hay điều phối giữa nhiều module không?
* [ ] **Không N+1 khi ánh xạ DTO danh sách:** Khi map `Page`/danh sách sang Response DTO, các quan hệ `LAZY` (to-one như `category`/`user`, hoặc tổng hợp phụ) đã được fetch cùng query/projection hoặc batch theo danh sách ID thay vì phát sinh truy vấn lặp theo từng bản ghi chưa?