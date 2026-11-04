# EventKit implementation plan

## 1. Mục tiêu
- Xây dựng và hoàn thiện backend EventKit theo kiến trúc Spring Boot + Java 17 + Maven.
- Đảm bảo hệ thống chạy ổn định với Oracle, JWT, upload file, email OTP, payment sandbox, và AI integration.
- Giữ chuẩn naming Java, constructor injection, unit test JUnit 5 + Mockito.

## 2. Kiến trúc hiện tại
- `backend.EventKit_main`: package root ứng dụng.
- `controller`: API layer.
- `service`: business logic.
- `repository`: Spring Data JPA repositories.
- `entity`: domain model map với DB.
- `dto`: request/response payload.
- `security`: JWT filter, util, auth context.
- `config`: security, CORS, data seeder.
- `exception`: exception handling.

## 3. Vấn đề cần kiểm tra và đồng bộ
- Cấu hình `application.properties` phải rõ ràng và không còn placeholder trùng lặp.
- Chạy build/test để xác nhận trạng thái hiện tại trước khi chỉnh sửa chức năng.
- Xác nhận DB Oracle schema phù hợp với entity hiện có.
- Kiểm tra các endpoint auth, item, rental, payment, admin, upload.

## 4. Nhiệm vụ implementation

### 4.1. Cấu hình và môi trường
- Giữ `spring.datasource` đúng với Oracle local.
- Hoàn thiện `app.jwt.*`, upload path, admin seed, email config.
- Bật/tắt tùy chọn VNPAY, AI, social login theo môi trường.
- Đảm bảo `server.port` phù hợp với FE đang gọi.

### 4.2. Auth / Security
- Review `AuthController`, `AuthService`, `SocialAuthService`, `JwtUtil`, `JwtAuthFilter`.
- Kiểm tra refresh token flow, access token validation, admin login flow.
- Đảm bảo `CurrentUser` lấy được userId đúng từ JWT.
- Chạy unit test cho auth logic.

### 4.3. User / Profile / KYC
- Review `UserService`, `UserController`, `OwnerProfileController`, `KycController`.
- Kiểm tra cập nhật profile, KYC status, role admin/owner.
- Đảm bảo response DTO đúng và không leak dữ liệu nhạy cảm.

### 4.4. Item / Category / Review
- Review CRUD item, category list, image upload, availability logic.
- Kiểm tra item ownership và permission checks.
- Review review creation, rating aggregation, validation rules.

### 4.5. Rental / Payment / Payout
- Review `RentalController`, `RentalService`, `PaymentController`, `PayoutController`.
- Xác nhận trạng thái thuê: pending, confirmed, completed, cancelled, disputed.
- Kiểm tra luồng thanh toán sandbox, return URL, IPN, payout delay.
- Đảm bảo tính toán phí dịch vụ và giải ngân đúng.

### 4.6. Notification / Messaging / Admin
- Review notification trigger logic, message conversation flow, admin moderation.
- Kiểm tra route permissions theo role ADMIN.
- Đảm bảo admin seed user được tạo đúng khi chạy ứng dụng lần đầu.

### 4.7. Testing
- Viết unit test cho service chính: auth, user, rental, payment.
- Chọn test case quan trọng: login fail, invalid token, user not found, payment success/failure, item ownership check.
- Dùng Mockito để mock repository/service, JUnit 5 cho assertions.

## 5. Quy tắc triển khai
- Dùng constructor injection cho mọi service dependency.
- Tên class/method/field theo Java naming convention.
- Không để magic string lặp lại; dùng constant hoặc enum nếu cần.
- Bảo toàn cấu trúc package hiện có.
- Mỗi thay đổi cần chạy compile/test tương ứng.

## 6. Kết quả mong đợi
- Dự án build thành công bằng Maven.
- Auth và role security hoạt động đúng.
- Item/Rental/Payment flow hoàn thiện và chạy được với DB/local env.
- Các tính năng optional như email OTP, VNPAY, AI hoạt động hoặc fail graceful khi chưa cấu hình.

## 7. Bước thực hiện ưu tiên
1. Kiểm tra build hiện tại và xác nhận môi trường config.
2. Review auth + JWT flow.
3. Review rental/payment flow.
4. Review item upload + permission.
5. Viết test cho service core.
6. Fix lỗi còn lại và validate toàn bộ.
