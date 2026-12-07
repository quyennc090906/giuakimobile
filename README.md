# SwiftShop

Ứng dụng thương mại điện tử demo gồm website React/Vite và ứng dụng di động Expo React Native, dùng chung API Express và SQLite phía server. Bản di động bổ sung Expo SQLite để lưu lịch sử/đơn chờ đồng bộ ngay trên thiết bị.

## Yêu cầu

- Node.js 22.13 trở lên (API dùng `node:sqlite`; Expo SDK 58 cũng yêu cầu Node 22.13 trở lên).
- npm 10 trở lên.
- Trình duyệt hiện đại. Camera cần `localhost` hoặc HTTPS và quyền truy cập camera.

## Cài đặt và chạy

Mở terminal tại thư mục dự án:

```bash
npm install
npm --prefix client install
npm --prefix server install
npm --prefix mobile install
npm run dev
```

Mở frontend tại http://localhost:5173. Nếu cổng này đang được dùng, Vite tự chọn cổng kế tiếp và in địa chỉ trong terminal. API chạy tại http://localhost:4000. Lần chạy backend đầu tiên tự tạo `server/database/swiftshop.sqlite`, các bảng và 24 sản phẩm mẫu. SQLite được dùng trực tiếp từ Node.js, không cần cài server database riêng.

### Mở website trên điện thoại

1. Kết nối điện thoại và máy tính cùng Wi-Fi. Trên máy tính, chạy `ipconfig` và lấy **IPv4 Address** của adapter Wi-Fi (ví dụ `192.168.1.20`; không dùng địa chỉ của `vEthernet`, WSL hoặc adapter đang disconnected).
2. Tại thư mục dự án, chạy `npm.cmd run dev`. Lệnh này khởi động cả API và website; Vite lắng nghe trên mạng nội bộ và chuyển tiếp `/api` tới API trên máy tính.
3. Mở địa chỉ `http://<IPv4-của-máy-tính>:5173` trên trình duyệt điện thoại, ví dụ `http://192.168.1.20:5173`. Nếu Vite báo dùng cổng khác, thay `5173` bằng cổng được in trong terminal.
4. Nếu không mở được trang, cho phép Node.js qua Windows Firewall trên mạng Private và kiểm tra điện thoại vẫn cùng Wi-Fi. Để camera quét mã hoạt động trong trình duyệt điện thoại, website cần HTTPS; trên HTTP LAN, các tính năng khác vẫn dùng được.

Đây là website chạy trong trình duyệt điện thoại, không phải app Expo. Muốn mở app Expo, làm theo mục “Chạy ứng dụng Expo trên điện thoại” bên dưới.

Chạy riêng từng phần:

```bash
npm run dev:server
npm run dev:client
```

Tạo bản build frontend:

```bash
npm run build
```

## Chạy ứng dụng Expo trên điện thoại

1. Cài **Expo Go** trên Android/iPhone và kết nối điện thoại với cùng Wi-Fi với máy tính.
2. Tìm IPv4 của máy tính bằng `ipconfig` (ví dụ `192.168.1.20`). Tạo `mobile/.env` từ `mobile/.env.example`, rồi đặt:

   ```env
   EXPO_PUBLIC_API_URL=http://192.168.1.20:4000/api
   ```

3. Cho phép Node.js nhận kết nối mạng riêng trong Windows Firewall nếu được hỏi. Khởi động backend trong terminal đầu tiên:

   ```bash
   npm run dev:server
   ```

4. Cài và khởi động ứng dụng di động trong terminal thứ hai:

   ```bash
   npm.cmd --prefix mobile install
   npm.cmd run dev:mobile
   ```

5. Quét QR hiển thị trong terminal bằng Expo Go mới nhất. Với Android Emulator có thể dùng `http://10.0.2.2:4000/api`; iOS Simulator dùng `http://localhost:4000/api`.

Kết nối camera cần chạy trên điện thoại/emulator có camera và cấp quyền. Expo Haptics gọi phản hồi rung của thiết bị; thiết bị cần hỗ trợ và bật rung.

## Cấu hình

Mặc định client dùng proxy Vite `/api` sang `http://localhost:4000`. Có thể đặt `VITE_API_URL` trong `client/.env.local` nếu API nằm ở địa chỉ khác. Server nhận `PORT`, `CLIENT_ORIGIN` và `DB_PATH`. Xem `server/.env.example`.

### Tài khoản và hồ sơ (Phần 1)

- Đăng ký/đăng nhập tại trang **Đăng nhập** (`/login`), **Đăng ký** (`/register`) hoặc qua nút tài khoản trên thanh đầu trang. Mật khẩu tối thiểu 8 ký tự được băm bằng bcrypt (`password_hash` không bao giờ trả ra API); API cấp JWT 7 ngày, client lưu qua Zustand (`useAuthStore`), Axios tự gắn `Authorization: Bearer` và tự đăng xuất khi gặp `401`.
- Đặt `JWT_SECRET` trong `server/.env` thành chuỗi ngẫu nhiên dài trước khi triển khai (xem `server/.env.example`). Giá trị dự phòng chỉ dành cho phát triển cục bộ.
- Các endpoint `/api/auth` có giới hạn tần suất (rate limit) theo IP để chống thử mật khẩu hàng loạt.
- Hồ sơ người mua (`/account`) hỗ trợ sửa tên, số điện thoại, ảnh đại diện dạng URL, đổi mật khẩu và sổ địa chỉ nhiều địa chỉ (đặt mặc định, xóa); địa chỉ mặc định tự điền ở Checkout khi đã đăng nhập.
- Tài khoản đăng ký mới có vai trò `buyer`. Đơn đặt khi đăng nhập được gắn `Orders.user_id`; khách chưa đăng nhập vẫn đặt COD và dùng lịch sử lưu trên thiết bị như trước. `GET /api/orders` chỉ trả đơn của tài khoản đang đăng nhập (khách nhận `[]` từ server và dùng bản sao cục bộ); đơn hàng và thanh toán có `user_id` chỉ đọc được bởi chủ đơn, shop có sản phẩm trong đơn hoặc `admin`.
- SQLite tự seed 3 tài khoản mẫu khi khởi động (migration an toàn, không xóa dữ liệu cũ), cùng mật khẩu `SwiftShop@123`:
  - `buyer@demo.vn` (vai trò `buyer`)
  - `seller@demo.vn` (vai trò `seller`)
  - `admin@demo.vn` (vai trò `admin`)

API tài khoản: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/me`, `PATCH /api/auth/password`, `POST /api/auth/addresses`, `PATCH /api/auth/addresses/:id/default`, `DELETE /api/auth/addresses/:id`. Endpoint hồ sơ và địa chỉ yêu cầu JWT (`requireAuth`); phân quyền vai trò dùng `requireRole`.

### Thanh toán QR / Chuyển khoản (Phần 2)

- Checkout hỗ trợ hai phương thức: **COD** (`cod`) và **Chuyển khoản QR** (`bank_transfer`). Hàng chờ đồng bộ ngoại tuyến chỉ áp dụng cho đơn COD; chuyển khoản QR yêu cầu kết nối mạng.
- Khi đặt đơn `bank_transfer`, server tự tính lại tổng tiền từ bảng `Products`, tạo bản ghi `Payments` với trạng thái `pending` và hạn 15 phút, đồng thời trả về chuỗi VietQR (EMVCo TLV + CRC16) chứa ngân hàng, số tài khoản, số tiền và nội dung là mã đơn.
- Trang **Checkout** hiển thị mã QR (render bằng thư viện `qrcode`), thông tin chuyển khoản, đồng hồ đếm ngược 15 phút và tự kiểm tra trạng thái. Nút **"Giả lập đã thanh toán"** chỉ hiển thị ở chế độ phát triển (`NODE_ENV=development` / `import.meta.env.DEV`).
- Trang **Đơn hàng** (`/orders`) và **Chi tiết đơn hàng** (`/orders/:id`) hiển thị phương thức thanh toán và trạng thái thanh toán (`Chờ thanh toán`, `Đã thanh toán`, `Hết hạn`, `Thất bại`); đơn chuyển khoản chưa thanh toán vẫn hiển thị lại mã QR để hoàn tất.

API thanh toán: `POST /api/payments`, `GET /api/payments/order/:orderId`, `GET /api/payments/:id`, `POST /api/payments/:id/simulate` (chỉ development), `POST /api/payments/webhook` (kiểm tra chữ ký HMAC-SHA256 qua header `x-payment-signature`), `POST /api/payments/:id/confirm` (admin). Cấu hình tùy chọn `BANK_BIN`, `BANK_NAME`, `BANK_ACCOUNT`, `BANK_ACCOUNT_NAME`, `BANK_CITY`, `PAYMENT_WEBHOOK_SECRET` trong `server/.env`.

### Gian hàng và kênh người bán (Phần 3)

- Đăng ký shop tại **Bán hàng** sau khi đăng nhập. Tài khoản chuyển sang vai trò `seller`; shop có slug riêng và trạng thái ban đầu `pending`.
- Trang công khai `/shop/:slug` hỗ trợ tìm kiếm, sắp xếp giá/mới nhất, theo dõi và chia sẻ. Trang chi tiết sản phẩm có liên kết về shop.
- Kênh `/seller` chỉ cho chủ shop đã đăng nhập: xem số liệu bán hàng, đơn gần đây, sản phẩm bán chạy/sắp hết; thêm sản phẩm, màu/kích cỡ với tồn kho theo biến thể; tạo mã EAN-13 khi bỏ trống; cập nhật thông tin shop và trạng thái đơn.
- Đơn COD trừ tồn kho theo biến thể trong giao dịch SQLite. API mới xác định shop từ JWT nên không nhận shop ID tùy chọn từ client. Các endpoint ghi cũ `/api/sellers` đã đóng; dùng `/api/shops` và `/api/seller`.

API shop: `POST /api/shops`, `GET /api/shops/mine`, `PATCH /api/shops/mine`, `GET /api/shops/:slug`, `POST|DELETE /api/shops/:slug/follow`. API người bán: `GET /api/seller/overview`, `GET /api/seller/orders`, `POST /api/seller/products`, `PATCH|DELETE /api/seller/products/:id`, `PATCH /api/seller/orders/:id/status`.

## Chức năng

- Trang chủ có chương trình giới thiệu, danh mục, sản phẩm nổi bật và sản phẩm mới.
- Tìm kiếm theo tên/mô tả/mã vạch, debounce 400 ms, lọc theo danh mục cha và danh mục con.
- Trang chi tiết cho chọn màu, kích cỡ và số lượng trước khi thêm hàng.
- Giỏ hàng Zustand lưu ở LocalStorage, gộp sản phẩm có cùng mã và biến thể, đổi biến thể, tăng/giảm số lượng và xác nhận trước khi xóa.
- Checkout COD kiểm tra họ tên, số điện thoại và địa chỉ. Tạo mã đơn hàng, lưu vào SQLite và giữ bản sao LocalStorage. Nếu API mất kết nối, đơn vẫn được lưu cục bộ và đồng bộ khi kết nối trở lại.
- Lịch sử/chi tiết đơn hàng đọc từ API và ghép bản sao cục bộ để xem ngoại tuyến.
- Quét mã vạch bằng `@zxing/browser`; tìm mã thủ công vẫn dùng được khi không cấp quyền camera. Trình duyệt rung bằng Web Vibration API khi đọc trúng sản phẩm và thiết bị hỗ trợ.
- Loading, báo lỗi API, toast thành công, thông báo rỗng và trang 404.
- Ứng dụng Expo di động tại `mobile/`: dùng cùng API cho danh mục/tìm kiếm debounce, chi tiết biến thể, giỏ Zustand đồng bộ AsyncStorage, checkout COD, lịch sử offline qua Expo SQLite và hàng chờ đồng bộ khi có mạng; quét mã bằng Expo Camera, phản hồi bằng Expo Haptics.
- Giao diện tông trung tính ấm với điểm nhấn đất nung, thẻ sản phẩm bo góc và có chuyển động nhẹ; website tự đổi bảng màu theo cài đặt sáng/tối của thiết bị và tôn trọng tùy chọn giảm chuyển động.

## Kiểm tra nhanh

1. Mở trang chủ, kiểm tra 24 sản phẩm và các danh mục.
2. Tìm “áo” trên thanh tìm kiếm. Kết quả cập nhật sau khoảng 400 ms. Chọn danh mục “Thời trang”, rồi danh mục con.
3. Mở sản phẩm, thử thêm vào giỏ khi chưa chọn màu/kích cỡ để thấy kiểm tra bắt buộc. Chọn biến thể, đổi số lượng và thêm hàng.
4. Vào giỏ, thử đổi biến thể; sản phẩm trùng mã và biến thể sẽ gộp số lượng. Thử nút xóa để kiểm tra xác nhận.
5. Thanh toán COD với họ tên, điện thoại 10 chữ số và địa chỉ. Đơn phải xuất hiện trong trang chi tiết và lịch sử. Tải lại trang để xác nhận giỏ trống và lịch sử vẫn còn.
6. Ngắt kết nối mạng rồi mở lịch sử đơn hàng đã tải trước đó. Đơn cục bộ vẫn đọc được. Khi có mạng trở lại, đơn chờ đồng bộ sẽ gửi lên API.
7. Trong trang quét mã, thử nhập `001000000001` để mở sản phẩm mẫu. Quét camera cần quyền camera; rung chỉ hoạt động trên thiết bị/trình duyệt hỗ trợ `navigator.vibrate`.
8. Mở một URL không tồn tại để xem trang 404.
9. Mở ứng dụng Expo trong Expo Go, tìm “áo”, mở sản phẩm để chọn màu/kích cỡ, thêm vào giỏ rồi đổi biến thể/số lượng.
10. Đặt một đơn COD và kiểm tra trong tab đơn hàng. Bật chế độ máy bay rồi mở chi tiết đơn để xác nhận SQLite trên thiết bị còn dữ liệu; bỏ chế độ máy bay để hàng chờ đồng bộ lên API.
11. Trong tab Quét mã, cấp quyền camera rồi quét mã sản phẩm; có thể thử mã mẫu `001000000001`. Xác nhận phản hồi rung trên điện thoại hỗ trợ.

## API

- `GET /api/health`
- `GET /api/categories`
- `GET /api/products?q=...&category=...&featured=true&is_new=true`
- `GET /api/products/:id`
- `GET /api/products/barcode/:barcode`
- `GET /api/orders`, `GET /api/orders/:id`, `POST /api/orders`, `PATCH /api/orders/:id/cancel`
- `POST /api/payments`, `GET /api/payments/order/:orderId`, `GET /api/payments/:id`, `POST /api/payments/:id/simulate` (dev), `POST /api/payments/webhook`, `POST /api/payments/:id/confirm` (admin)

SQLite có các bảng `Products`, `Categories`, `Orders`, `OrderItems`, `Payments` (cùng `Users`, `Addresses`, `Shops`, ...). API đặt đơn dùng transaction; tổng tiền sản phẩm được tính lại từ dòng hàng phía server. Mã đơn là idempotent để hỗ trợ gửi lại đơn chờ đồng bộ.

## Camera, rung và ngoại tuyến

- Camera: `getUserMedia` yêu cầu secure context. Dùng `http://localhost:5173` trên máy phát triển hoặc triển khai bằng HTTPS, rồi chấp thuận quyền camera.
- Rung: Web Vibration API chỉ hoạt động trên thiết bị và trình duyệt hỗ trợ, thường là điện thoại; máy tính để bàn có thể không rung.
- Ngoại tuyến: lịch sử đơn hàng và giỏ hàng có bản sao LocalStorage. Đồng bộ đơn chờ khi trình duyệt phát sự kiện `online`. Danh mục/sản phẩm vẫn cần API để tải mới.
- Trên Expo, camera/haptics dùng API native qua `expo-camera` và `expo-haptics`; lịch sử cùng đơn chờ đồng bộ được ghi vào CSDL `swiftshop.db` trong vùng dữ liệu riêng của app bằng `expo-sqlite`.

## Cấu trúc

```text
client/        React, Vite, Tailwind CSS, Router, Zustand, Axios, ZXing
mobile/       React Native + Expo, Zustand, Expo Camera/Haptics/SQLite, Axios
server/        Express REST API và SQLite
server/database/db.js   schema và seed dữ liệu lần đầu
```
