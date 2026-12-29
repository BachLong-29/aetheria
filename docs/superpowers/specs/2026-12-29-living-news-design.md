# Living mode — nút News và quà năm mới

## Mục tiêu

Nút **News** trên header Living mode mở tin mùa mới như design "Personal Dashboard Design"
(Living World), và nhận quà thật một lần.

## Cách đã cân nhắc

- **Quà thật (đã chọn):** thêm API, coins/gems cộng vào tài khoản.
- Chỉ hiển thị tin: nhanh hơn, không đụng server.

## Người dùng thấy gì

- Nút News (ngôi sao) trên header; chấm "1" khi chưa xem hoặc quà chưa nhận và còn hạn.
- Bấm: mề đay vàng qua cổng 3D, mở ra tin **The Year of First Light** với 3 dòng: quà năm mới,
  relic Perfect Day (mở relic), lên kế hoạch cho ngày mai (mở form thêm quest ngày mai).
- Nút **Claim the gift**: +500 coins, +5 gems; hết hạn sau **2027-01-07**. Đã nhận hoặc hết hạn
  thì nút là "Back to your day".
- Máy không có WebGL hoặc tắt 3D: cùng nội dung trên tranh tĩnh. Reduce motion: không chuyển động.
- Chữ tiếng Anh như design (Living World chưa có i18n).

## Cách làm

- Chép `announcement/` của design vào `public/living-world/announcement/`; dùng `three`, `gsap`
  đã có trong `world/vendor`.
- Nội dung tin và quà khai báo một chỗ ở server (`src/server/services/announcement.ts`).
- `GET /api/v1/announcement`: tin hiện tại + đã nhận hay chưa (ngày nhận).
- `POST /api/v1/announcement/claim`: trả một lần duy nhất cho mỗi user, ghi bằng
  `ProgressAward` (`kind: 'gift'`, khóa unique chặn lần hai). Không tính vào trần thưởng ngày.
  Quá hạn hoặc đã nhận: từ chối.
- App đưa tin vào dữ liệu Living mode qua postMessage như `shop`; 3D gửi yêu cầu nhận quà về app.
- "Đã xem" lưu ở trình duyệt, không lên server.

## Phạm vi

Chỉ Living mode trên web. Không làm: trang quản trị tin, nhiều tin cùng lúc, app điện thoại, dashboard 2D.

## Kiểm chứng

- Test: còn hạn, hết hạn, nhận lần hai, đổi dữ liệu sang 3D.
- Browser với DB giả: mở, nhận, số dư tăng, mở lại; khổ phone; không lỗi CSP.
- Spec chung: `aetheria-docs/requirements/living-mode.md`.
