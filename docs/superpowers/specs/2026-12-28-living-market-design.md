# Living mode — khu Market

## Mục tiêu

Xem và đổi reward ngay trong thế giới 3D, bằng dữ liệu thật, như một khu thứ 5 của đảo.

## Cách đã cân nhắc

- **A. Khu chợ 3D trên đảo (đã chọn):** đồng bộ với Hero, Projects, Relics.
- B. Chỉ thêm bảng danh sách: nhanh nhưng không có gì 3D.
- C. Đảo chợ tách riêng: đẹp hơn, nặng và nhiều việc hơn.

## Người dùng thấy gì

- Thanh khu có thêm tab **Market**; menu tìm kiếm của trang 3D cũng có.
- Camera bay tới khu chợ: tối đa 7 sạp, mỗi sạp một reward (icon nổi khối, màu theo rarity).
  Ưu tiên reward đổi được, rồi giá thấp trước.
- Bảng bên phải liệt kê mọi reward chưa `inactive`: tên, rarity, giá coin/gem, stock, và số
  coin/gem đang có. Trên phone là sheet dưới, giống các khu khác.
- Bấm sạp hoặc dòng thì chọn reward đó. Đổi được: nút **Redeem**, có bước xác nhận.
  Bị khóa: ghi lý do theo thứ tự `soldOut`, `level`, `rank`, `funds`.
- Đổi xong: coin/gem cập nhật, có hiệu ứng nhận thưởng. Lỗi: toast với thông báo của server.
- Chưa có reward: ghi chỗ tạo (Manage Rewards). Chữ trong trang 3D là tiếng Anh như các khu khác.

## Luồng dữ liệu

- App tải reward và gửi thêm khóa `shop` trong `living-world:data` (`utils/world-state.ts`).
  Tên `market` đã dùng cho giá vàng.
- 3D → app: `living-world:redeem { id }`.
- App → 3D: `living-world:redeemed { id, ok, reason }`. App gọi `useRedeemReward` như trang
  `/marketplace`; server kiểm lại mọi điều kiện. Số dư mới đến qua `living-world:data`.
- Đang gửi thì nút bị khóa, không đổi được hai lần.
- Tải reward lỗi: thế giới vẫn mở, khu Market báo không tải được.
- Mở thẳng `/living-world/index.html`: dùng reward mẫu, đổi chỉ trong trang.

## Phạm vi

Không làm: tạo/sửa reward, lịch sử đã đổi, battle pass, mua Streak Shield, thay đổi API.

## Kiểm chứng

- Test: ánh xạ reward sang `shop` (lọc, thứ tự, lý do khóa).
- Browser: mở Market, đổi một reward, số dư giảm; thử reward bị khóa; khổ desktop và phone;
  không có vi phạm CSP.
- Cập nhật `aetheria-docs/requirements/living-mode.md` (dưới 150 dòng).

## Người làm tự quyết

Vị trí khu chợ trên đảo, hình dạng sạp, góc camera, hiệu ứng.
