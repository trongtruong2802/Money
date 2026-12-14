# Ví An — quản lý tiền cá nhân

Ứng dụng tiếng Việt, VND, mobile-first, không tài khoản và không backend dữ liệu. HTML/CSS/JavaScript thuần, không dependency và không cần build. Dữ liệu ban đầu trống; không trộn số liệu mẫu với dữ liệu thật.

## Chạy

Cần Node.js 20 trở lên. Tại thư mục dự án:

```sh
npm start
```

Mở http://localhost:5173. Trên PowerShell chặn npm.ps1, dùng `npm.cmd start` hoặc `node server.mjs`. Server chỉ phục vụ tệp tĩnh, không nhận hoặc lưu dữ liệu tài chính. Dừng bằng Ctrl+C.

```sh
npm test
npm run check
```

Trên PowerShell có thể dùng `npm.cmd test` và `npm.cmd run check`. Bộ test bao gồm nghiệm thu, bảo toàn tiền khi chuyển, số nguyên, thiếu số dư, sửa/xóa/lùi ngày, khóa tháng, chốt trùng, tự chốt tuần tự và kiểm tra sao lưu.

## Cài lên điện thoại và offline

Đưa các tệp ứng dụng lên một hosting tĩnh có HTTPS: index.html, style.css, app.js, core.js, db.js, sw.js, manifest.webmanifest, icon.svg, icon-192.png, icon-512.png. Giữ các tệp cùng thư mục. Không cần máy chủ xử lý dữ liệu. Không đưa bản sao lưu cá nhân lên hosting.

1. Mở địa chỉ HTTPS trên điện thoại khi đang có mạng, chờ tải trang hoàn tất.
2. Android/Chrome: menu ⋮ → Cài đặt ứng dụng / Thêm vào màn hình chính.
3. iOS/Safari: Chia sẻ → Thêm vào Màn hình chính.
4. Mở lại từ biểu tượng, sau đó thử bật chế độ máy bay. Các màn hình, nhập giao dịch và báo cáo chạy từ cache; dữ liệu nằm trong IndexedDB.

HTTP qua IP mạng LAN chỉ dùng xem giao diện: hầu hết trình duyệt không cho Service Worker trên địa chỉ này. `localhost` là ngoại lệ trên chính máy đang chạy server; localhost trên điện thoại không trỏ về máy tính. Phiên bản bàn giao chưa được đưa lên HTTPS công khai.

Service Worker cache toàn bộ tài nguyên nội bộ, không tải font, thư viện hay biểu tượng từ CDN. Khi phát hành phiên bản mới, tăng CACHE trong sw.js; đóng tất cả cửa sổ ứng dụng rồi mở lại để worker mới kích hoạt. IndexedDB dùng phiên bản 1. Dữ liệu phiên bản 2 tự nâng cấp sổ và bản sao lưu phiên bản 1 khi đọc.

## Sử dụng

- Thu nhập luôn vào tiền chung. Tạo quỹ trong Quỹ → Tạo quỹ; tự nhập số tiền muốn chuyển, không chia phần trăm.
- Nhấn một quỹ để xem lịch sử, đổi tên/màu/biểu tượng, chuyển tiền hoặc lưu trữ. Chỉ lưu trữ khi số dư bằng 0. Có thể khôi phục quỹ.
- Dòng tiền: lọc theo tháng, loại, danh mục, nguồn/quỹ; tìm ghi chú, tên danh mục/quỹ. Nhấn giao dịch để xem, sửa, xóa.
- Báo cáo: thu, chi, chênh lệch và biểu đồ thanh chi theo danh mục, nguồn/quỹ. Chuyển tiền và chốt tháng không ảnh hưởng thu chi.
- Cài đặt: danh mục, ngày tự chốt 1–28, bật tự chốt, xuất/nhập JSON, hướng dẫn cài PWA, xóa dữ liệu bằng cách gõ XÓA.

## Quy tắc và chốt tháng

Số dư được tính từ toàn bộ giao dịch, không có trường số dư độc lập. Số tiền là số nguyên VND dương trong miền số nguyên an toàn JavaScript. Giao dịch được sắp theo ngày địa phương YYYY-MM-DD và thứ tự tạo ổn định trong ngày. Không nhập giao dịch tương lai. Mọi sửa/xóa tính lại toàn bộ lịch sử và bị từ chối nếu làm âm bất kỳ nguồn nào tại bất kỳ thời điểm nào. Ngày cùng ngày dùng thứ tự tạo; sửa không đổi thứ tự này.

Chốt tháng tạo các giao dịch chuyển từ từng quỹ chi tiêu về tiền chung, lưu tháng, thời điểm và các khoản hoàn quỹ. Tháng cũ chốt ở ngày cuối tháng; tháng hiện tại chốt ở ngày hôm nay. Xem trước và xác nhận là bắt buộc cho chốt thủ công. Sau khi chốt, tháng đó và các tháng trước bị khóa chỉnh sửa, không thể chốt lại. Vì vậy chỉ chốt tháng hiện tại khi đã ghi đủ giao dịch; không thể nhập thêm trong tháng sau khi chốt.

Tự chốt chạy khi khởi động app từ ngày đã thiết lập trong tháng mới (mặc định ngày 1). Xử lý từ tháng có giao dịch đầu tiên đến tháng vừa kết thúc theo thứ tự, bỏ qua các tháng đã khóa. Không chạy nền khi app đóng. Không xóa lịch sử. Nếu chốt một tháng cũ làm thiếu tiền cho giao dịch tháng sau, thao tác bị từ chối toàn bộ, hiển thị lỗi; cần điều chỉnh các giao dịch chưa khóa trước khi chốt. Thiết lập bật tự chốt áp dụng lần mở tiếp theo.

## Sao lưu và riêng tư

Bản JSON gồm schemaVersion, revision, bills, funds, categories, transactions, closings, settings. Nhập kiểm tra cấu trúc, tham chiếu, ngày, số tiền, lịch sử chốt và số dư trước khi hiện xem trước; tối đa 10 MB. Không hỗ trợ gộp: nhập thay thế toàn bộ sau khi gõ THAY THẾ; có nút xuất dữ liệu hiện tại trước khi thay thế. Không tự chuyển đổi schema chưa hỗ trợ.

IndexedDB lưu nguyên trạng trong một transaction nguyên tử. Revision ngăn hai tab ghi đè âm thầm; tab cũ cần tải lại nếu xảy ra xung đột. Dữ liệu và bản JSON chưa mã hóa. Không có analytics, đồng bộ hoặc truyền dữ liệu tài chính ra mạng.

Dữ liệu gắn với thiết bị, trình duyệt, profile và origin (giao thức + tên miền + cổng). Đổi địa chỉ, trình duyệt hoặc thiết bị không tự chuyển dữ liệu. Xóa dữ liệu website, dùng chế độ riêng tư, mất máy hoặc trình duyệt thu hồi lưu trữ có thể làm mất dữ liệu. Gỡ/cài lại PWA không đảm bảo giữ dữ liệu. Hãy xuất sao lưu thường xuyên, cất ở nơi riêng tư và thử phục hồi. App không thay thế sao kê ngân hàng.

## Cấu trúc

- core.js: mô hình, kiểm tra dữ liệu, tính số dư, cập nhật giao dịch, báo cáo và chốt tháng.
- db.js: IndexedDB, ghi nguyên tử và kiểm tra revision.
- app.js: màn hình, form, lọc, sao lưu, thông báo và cài đặt.
- style.css: giao diện responsive, thanh điều hướng dưới, dialog và trạng thái trống.
- sw.js, manifest.webmanifest, icon*: PWA và offline.
- core.test.js: kiểm thử bằng Node test runner.
- server.mjs: server tĩnh phục vụ phát triển, không phải backend dữ liệu.

## Nghiệm thu thủ công

1. Thêm thu nhập 10.000.000; tạo Ăn trưa và Đi chơi.
2. Chuyển tiền chung → Ăn trưa 1.000.000; → Đi chơi 500.000.
3. Chi 100.000 từ Ăn trưa. Tổng quan: tiền chung 8.500.000; Ăn trưa 900.000; Đi chơi 500.000; tổng 9.900.000.
4. Quỹ → chọn tháng giao dịch → Xem trước chốt → xác nhận. Tiền hoàn 1.400.000; tiền chung 9.900.000; hai quỹ 0. Báo cáo chi vẫn 100.000.
5. Xuất JSON, kiểm tra nhập bằng xem trước; thử giao dịch thiếu số dư; thử offline sau lần tải đầu; kiểm tra bàn phím và bố cục trên thiết bị thật.

Đã kiểm tra nghiệp vụ bằng test tự động và cú pháp JavaScript. Môi trường bàn giao không có trình duyệt kết nối: chưa kiểm chứng trực quan, IndexedDB/Service Worker trên trình duyệt thật hoặc cài PWA trên iOS/Android. Cần chạy checklist thủ công trên thiết bị mục tiêu trước khi phát hành rộng rãi.

## Tri?n khai Vercel

Import repository Money, d?ng nh?nh main v? Root Directory l? th? m?c g?c. T?p vercel.json ??t Framework th?nh Other, ch?y node build.mjs v? ph?c v? dist. Kh?ng d?ng npm start tr?n Vercel. Build ch? sao ch?p 10 t?i nguy?n tr?nh duy?t; server.mjs ch? d?ng ph?t tri?n c?c b?.

N?u deployment c? b?o 500 FUNCTION_INVOCATION_FAILED, tri?n khai commit c? vercel.json n?y. Ki?m tra Build Logs c? d?ng Built 10 static assets in dist/ v? tr?ng th?i Ready. D?ng t?n mi?n Production hi?n c? ?? gi? nguy?n origin l?u d? li?u.

## Lập kế hoạch và ghi nhanh

- Tổng quan → Ghi chi nhanh. Nhập 35k, 1tr5 hoặc số nguyên VND. Dùng nút nghìn/triệu trên điện thoại. Chọn một khoản gần đây để điền lại rồi kiểm tra trước khi lưu.
- Tổng quan → Quản lý hoặc Quỹ → Khoản cố định. Nhập khoản lặp hằng tháng, ngày 1–31, danh mục và số dự trù. Tháng ngắn dùng ngày cuối tháng. App nhắc trong màn hình, chỉ theo dõi dự trù tháng hiện tại và không tự ghi nợ. Dùng Ghi đã trả một lần trong tháng, có thể sửa số thực trả. Giao dịch nhập ngoài luồng này không tự khớp hóa đơn. Dừng lặp giữ nguyên chi phí đã ghi.
- Quỹ → Mục tiêu tiết kiệm. Tạo mục tiêu, góp từ tiền chung, rút về tiền chung. Các lần chuyển không tính vào thu chi. Mục tiêu giữ số dư qua kỳ chốt. Xem lịch sử trong chi tiết quỹ.
- Mức còn có thể chi hôm nay là gợi ý. Với mỗi nguồn, lấy số dư hiện tại cộng khoản chi linh hoạt hôm nay, trừ dự trù chưa trả của tháng (chỉ cho tiền chung), chia số ngày còn lại kể cả hôm nay, làm tròn xuống rồi trừ chi linh hoạt hôm nay. Cộng các kết quả không âm, bỏ qua tiết kiệm. Dự trù không khóa tiền thật trong sổ.
- Báo cáo → Thói quen chi tiêu. Mức trung bình tính cả ngày không chi, so sánh số ngày tương ứng giữa hai tháng dựa trên sổ đã nhập. Dữ liệu thiếu có thể ảnh hưởng kết quả.

## Hỗ trợ thanh toán VCB trên Android

Tổng quan → Quét QR · VCB. Có thể mở camera, chọn ảnh hoặc nhập thủ công. jsQR 1.4.0 được đóng gói tại vendor, giấy phép Apache-2.0 kèm mã nguồn. Ảnh được đọc trên thiết bị. Bộ đọc chỉ nhận VietQR chuyển khoản VND tới tài khoản, kiểm tra CRC và cấu trúc. QR ví, QR đường dẫn, QR thẻ và QR thanh toán khác không được hỗ trợ. Tên người nhận cần kiểm tra trực tiếp tại ngân hàng.

Chọn nguồn chi, danh mục và lưu khoản chờ. Nhấn sao chép thông tin rồi Mở VCB Digibank. Liên kết mở app qua https://dl.vietqr.io/pay?app=vcb của VietQR.io, chỉ truyền mã app, không truyền dữ liệu thanh toán. Vietcombank được danh sách deeplink công bố là không hỗ trợ autofill. Nếu không mở được, tự mở VCB và quét lại QR hoặc dán thông tin. Cần Internet và ứng dụng VCB được cài trên Android.

Quay lại Ví An → Chờ xác nhận → chọn khoản → Tôi đã thanh toán → chọn ngày thực trả. Chỉ ghi khi số tiền thực trả khớp và VCB báo thành công. Hủy khoản chờ không hủy giao dịch ngân hàng. App không truy cập tài khoản, không giữ mật khẩu/OTP, không xác minh thanh toán tự động. Khoản chờ không giữ chỗ ngân sách. Số dư được kiểm tra khi tạo và khi xác nhận. Nếu đã chi hết tiền hoặc tháng đã khóa, việc ghi bị từ chối và khoản chờ vẫn được giữ. Có thể xử lý sổ trước rồi xác nhận lại. Xác nhận thành công một lần được khóa khỏi ghi lặp, kể cả khi bạn xóa khoản chi sau đó trong Dòng tiền.

Schema dữ liệu 3 giữ các khoản chờ và trạng thái trong cùng bản sao lưu. Nâng cấp được dữ liệu phiên bản 1, 2. Đã kiểm tra bằng test nghiệp vụ và biểu mẫu mô phỏng. Camera và chuyển app cần kiểm chứng trên thiết bị Android có VCB Digibank, chưa được xác nhận trên điện thoại thật.
