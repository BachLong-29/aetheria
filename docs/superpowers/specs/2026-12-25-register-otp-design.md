# Đăng ký có xác thực email bằng mã OTP

## Mục tiêu

- Chống spam đăng ký.
- Tăng an toàn cho người dùng.
- Luồng đăng ký chuyên nghiệp hơn, web và app giống nhau.

## Cách tiếp cận

| Hướng                                           | Đánh đổi                                        |
| ----------------------------------------------- | ----------------------------------------------- |
| A. Siết luồng hiện tại (rate limit, báo lỗi rõ) | Không chặn được email giả hoặc email người khác |
| **B. A + mã OTP qua email (đã chọn)**           | Cần gửi mail                                    |
| C. B + CAPTCHA                                  | App phải nhúng WebView; để sau nếu bị spam thật |

Gửi mail bằng Gmail SMTP (`nodemailer`), miễn phí, không cần tên miền.

## Luồng

1. Người dùng nhập tên, email, password, xác nhận password.
2. `POST /api/v1/auth/register/start`: server lưu bản đăng ký chờ, gửi mã 6 số, trả `registrationId`.
3. Màn hình nhập mã: có đếm ngược gửi lại và nút quay lại sửa email.
4. `POST /api/v1/auth/register/verify` với `registrationId` và mã: tạo user, trả `{ user, tokens }`.
5. Web và app đăng nhập luôn. Lỗi hiện tại của app được sửa theo.

`POST /api/v1/auth/register/resend` gửi mã mới cho cùng `registrationId`.
`POST /api/v1/auth/register` cũ bị xoá.

## Quy tắc an toàn

- User chỉ được tạo sau khi nhập đúng mã.
- Mỗi lần `start` là một bản chờ riêng. Mã chỉ khớp với `registrationId` của nó, nên người khác
  đăng ký trùng email không thể chen password của họ vào tài khoản của bạn.
- Chỉ lưu hash của password và của mã.
- Mã sống 10 phút, sai tối đa 5 lần. Gửi lại cách nhau ít nhất 60 giây.
- Email đã có tài khoản: trả lời y hệt trường hợp bình thường, mail gửi đi báo
  "bạn đã có tài khoản" thay vì mã. Người ngoài không dò được email nào đã đăng ký.
- Thiếu cấu hình SMTP: trả 503, không tạo tài khoản.

## Giới hạn (lưu trong MongoDB)

| Đối tượng               | Mức                                 |
| ----------------------- | ----------------------------------- |
| `start` theo IP         | 5 lần / giờ                         |
| Mail theo địa chỉ nhận  | 3 mail / giờ                        |
| Tổng mail toàn hệ thống | 200 mail / ngày (giữ hạn mức Gmail) |
| Login theo IP + email   | 10 lần / 15 phút                    |

## Giao diện

- Yêu cầu password (8 ký tự, chữ hoa, số) được đánh dấu dần khi gõ.
- Lỗi cụ thể: sai mã, mã hết hạn, gửi quá nhiều lần, mật khẩu không khớp.
- Web: en, vi, th. App: en, vi. Mail theo ngôn ngữ người dùng đang chọn.

## Cấu hình

`SMTP_USER`, `SMTP_PASS` (App Password), đặt trong `.env` và trên Vercel.

## Ngoài phạm vi

Quên mật khẩu, CAPTCHA, xác thực lại tài khoản cũ, đăng nhập bên thứ ba.
Tài khoản cũ giữ nguyên, không bị ảnh hưởng.

## Để người làm quyết định

Cấu trúc file, nội dung và kiểu dáng mail, bố cục ô nhập mã.
