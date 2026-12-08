# Chạy API smoke tests

Thư mục này chứa các test tự động cơ bản cho API của dự án. Test dùng runner
`node:test` tích hợp trong Node.js, không cần cài package bổ sung.

## Cách chạy

1. Mở terminal thứ nhất, khởi động backend:

   ```powershell
   cd backend
   npm run dev
   ```

2. Mở terminal thứ hai tại thư mục gốc dự án và chạy test:

   ```powershell
   node --test tests\api.smoke.test.mjs
   ```

Mặc định test gọi backend tại `http://localhost:5000`. Nếu backend chạy ở địa
chỉ khác, đặt biến môi trường trước khi chạy:

```powershell
$env:MAY_TEST_API_URL = "http://localhost:5000"
node --test tests\api.smoke.test.mjs
```

## Các trường hợp hiện có

- API Stylist thành viên từ chối request chưa đăng nhập.
- Guest Stylist từ chối tin nhắn rỗng.
- Guest Stylist yêu cầu consent trước khi gọi nhà cung cấp AI.
- API thử đồ từ chối request thiếu ảnh trước khi gọi FASHN.

Các test này không gọi Gemini/FASHN, không cần JWT và không ghi dữ liệu vào
MySQL. Chúng kiểm tra endpoint và validation cơ bản; muốn kiểm thử luồng thành
công cần bổ sung test riêng với dữ liệu/môi trường thử nghiệm.
