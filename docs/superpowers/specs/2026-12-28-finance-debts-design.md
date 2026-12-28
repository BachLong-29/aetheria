# Finance — Nợ và cho mượn

## Mục tiêu

Ghi mình nợ ai, ai nợ mình, đã trả bao nhiêu, còn bao nhiêu. Chỉ là sổ ghi nhớ: **không đụng số
dư ví, giao dịch, budget hay báo cáo**.

## Cách đã cân nhắc

- Đổi số dư ví theo khoản nợ: ví khớp thực tế, nhưng phức tạp hơn.
- **Sổ ghi nhớ riêng (đã chọn):** đơn giản, ít rủi ro; ví do user tự ghi.
- Chọn từng khoản có đổi ví hay không: linh hoạt, nhiều nhánh nhất.

## Người dùng thấy gì

- Tab mới **Nợ** trong `/finance` (`/finance/debts`).
- Hai ô tổng: **Tôi còn nợ** và **Người khác còn nợ tôi**.
- Hai nhóm **Tôi nợ** / **Cho mượn**. Mỗi khoản: tên người, số còn lại trên tổng, thanh tiến độ,
  ngày, hạn trả, ghi chú. Quá hạn thì tô đỏ. Sắp theo hạn gần nhất, không hạn xếp sau.
- Khoản đã trả đủ tự đóng, nằm ở mục **Đã xong** (thu gọn được).
- Thêm, sửa, xóa (xóa có xác nhận). **Ghi trả**: số tiền (mặc định bằng số còn lại), ngày, ghi chú.
  Trả nhiều lần được; xem lịch sử và xóa một lần trả ghi nhầm.
- Chữ đủ `en`, `vi`, `th`. Chạy tốt trên phone, tablet, desktop.

## Dữ liệu và API

Model `Debt`: `userId`, `direction` (`borrowed` | `lent`), `person` (≤80), `amount` (>0), `date`,
`dueDate?`, `note?` (≤200), `payments[] { amount, date, note? }`.
Số còn lại và trạng thái tính từ `payments`, không lưu riêng.

| Method            | Endpoint `/api/v1/finance`       |
| ----------------- | -------------------------------- |
| `GET`, `POST`     | `/debts`                         |
| `PATCH`, `DELETE` | `/debts/:id`                     |
| `POST`            | `/debts/:id/payments`            |
| `DELETE`          | `/debts/:id/payments/:paymentId` |

Server từ chối: trả quá số còn lại, sửa tổng xuống thấp hơn số đã trả. Mỗi user chỉ thấy khoản của
mình.

## Phạm vi

Chỉ web. Không làm: lãi suất, nhắc hạn qua notification, đa tiền tệ, app điện thoại, trợ lý AI.

## Kiểm chứng

- Test: tính số còn lại, trạng thái, quá hạn, thứ tự; luật trả quá và sửa tổng.
- Browser: thêm, trả một phần, trả đủ, xóa; khổ phone và desktop.
- Spec chung: `aetheria-docs/requirements/finance-debts.md`, thêm tab vào `finance.md`.

## Người làm tự quyết

Bố cục card, icon, cách chia component.
