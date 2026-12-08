# MÂY Fashion & Stylist

Website thương mại thời trang MÂY gồm cửa hàng, tài khoản khách hàng, Stylist AI, thử đồ 2D và trang quản trị.

## Công nghệ

- Frontend: React 19, React Router 7, Vite 8, Bootstrap 5
- Backend: Node.js, Express 5
- Database: MySQL/MariaDB
- Xác thực: JWT và bcryptjs
- Tích hợp: Google OAuth, Google Gemini/OpenAI và FASHN try-on

## Chức năng

### Cửa hàng

- Xem danh mục và chi tiết sản phẩm
- Tìm kiếm, lọc sản phẩm và lưu sản phẩm yêu thích
- Quản lý size, màu và số lượng tồn kho
- Phong cách sản phẩm và liên kết affiliate
- Theo dõi lượt click affiliate

### Khách hàng

- Đăng ký, đăng nhập bằng email hoặc Google
- Quản lý thông tin tài khoản
- Lưu số đo cơ thể tùy chọn
- Xem lịch sử đơn hàng
- Trò chuyện và nhận gợi ý từ Stylist AI
- Chọn tối đa ba món trong outfit
- Thử đồ 2D bằng ảnh cá nhân và ảnh sản phẩm

### Quản trị

- Quản lý sản phẩm, danh mục, thương hiệu và biến thể
- Quản lý trạng thái, giá và phong cách sản phẩm
- Quản lý tài khoản khách hàng và tài khoản quản trị
- Quản lý thông tin cửa hàng
- Cấu hình nhà cung cấp và prompt Stylist AI
- Quản lý creator, outfit và quyền sử dụng nội dung
- Xem thống kê, nhật ký gợi ý và affiliate

## Cấu trúc thư mục

```text
DATN/
├── backend/
│   ├── config/           # Cấu hình kết nối MySQL
│   ├── migrations/       # SQL migration
│   ├── routes/           # API admin, customer, affiliate và try-on
│   ├── scripts/          # Tạo admin, reset mật khẩu và migration
│   ├── utils/            # Logic danh mục, matching Stylist và biến thể
│   ├── .env.example
│   └── server.js
├── frontend/
│   └── src/
│       ├── components/
│       ├── hooks/
│       ├── layouts/
│       ├── pages/
│       └── utils/
├── evaluation/
└── tests/
```

## Yêu cầu

- Node.js 20 trở lên
- npm
- MySQL hoặc MariaDB
- Tài khoản Google OAuth nếu sử dụng đăng nhập Google
- API key Gemini/OpenAI nếu bật Stylist AI
- API key FASHN nếu sử dụng thử đồ 2D

## Cài đặt

### 1. Cài dependencies

```powershell
cd .\backend
npm install

cd ..\frontend
npm install
```

### 2. Cấu hình backend

Tạo `backend/.env` từ file mẫu:

```powershell
Copy-Item .\backend\.env.example .\backend\.env
```

Điền các giá trị trong `backend/.env`:

```dotenv
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your-database-password
DB_NAME=be_datn

PORT=5000
ADMIN_JWT_SECRET=your-random-admin-secret
CUSTOMER_JWT_SECRET=your-random-customer-secret

GOOGLE_CLIENT_ID=your-google-client-id
GEMINI_API_KEY=your-gemini-key
OPENAI_API_KEY=your-openai-key
FASHN_API_KEY=your-fashn-key
```

`ADMIN_JWT_SECRET` và `CUSTOMER_JWT_SECRET` nên là chuỗi ngẫu nhiên dài. Không commit file `.env` hoặc API key.

### 3. Cấu hình frontend

Tạo `frontend/.env` nếu cần:

```dotenv
VITE_API_URL=http://localhost:5000
VITE_GOOGLE_CLIENT_ID=your-google-client-id
```

`VITE_GOOGLE_CLIENT_ID` phải trùng với `GOOGLE_CLIENT_ID` ở backend. Khi chạy production, đổi `VITE_API_URL` thành URL backend công khai.

### 4. Chuẩn bị và migration database

Tạo database MySQL trước:

```sql
CREATE DATABASE be_datn
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

Sau đó chạy migration:

```powershell
cd .\backend
node .\scripts\migrate-admin.js
```

Migration bổ sung các bảng Stylist, customer, creator, affiliate, phong cách, biến thể và nhật ký gợi ý. Migration là idempotent: có thể chạy lại để cập nhật cấu trúc.

## Tạo tài khoản quản trị

Thiết lập biến môi trường trong terminal rồi chạy:

```powershell
$env:ADMIN_EMAIL="admin@example.com"
$env:ADMIN_PASSWORD="Mot-Mat-Khau-Manh-2026"
$env:ADMIN_NAME="Quản trị viên"
node .\scripts\create-admin.js
```

Mật khẩu quản trị phải có ít nhất 12 ký tự. Script không ghi đè tài khoản admin đã tồn tại.

Để đổi mật khẩu admin:

```powershell
$env:ADMIN_EMAIL="admin@example.com"
$env:ADMIN_PASSWORD="Mat-Khau-Moi-Manh-2026"
node .\scripts\reset-admin-password.js
```

## Chạy dự án

Mở backend:

```powershell
cd .\backend
npm start
```

Hoặc chạy ở chế độ tự restart:

```powershell
npm run dev
```

Mở frontend ở terminal khác:

```powershell
cd .\frontend
npm run dev
```

Các địa chỉ mặc định:

- Cửa hàng: `http://localhost:5173`
- Backend: `http://localhost:5000`
- Kiểm tra database: `http://localhost:5000/api/test-db`
- Đăng nhập admin: `http://localhost:5173/admin/login`
- Stylist khách hàng: `http://localhost:5173/stylist`
- Tài khoản khách hàng: `http://localhost:5173/tai-khoan`

## Kiểm tra

Build frontend:

```powershell
cd .\frontend
npm run build
```

Chạy lint frontend:

```powershell
cd .\frontend
npm run lint
```

Kiểm tra các gói npm:

```powershell
cd .\frontend
npm audit

cd ..\backend
npm audit
```

Kiểm tra cú pháp JavaScript backend:

```powershell
Get-ChildItem .\backend -Recurse -Filter "*.js" |
  Where-Object { $_.FullName -notmatch "\\node_modules\\" } |
  ForEach-Object { node --check $_.FullName }
```

## Google OAuth

1. Tạo OAuth 2.0 Client ID dạng Web application.
2. Thêm origin frontend, ví dụ `http://localhost:5173`, vào Authorized JavaScript origins.
3. Đặt cùng Client ID vào `GOOGLE_CLIENT_ID` và `VITE_GOOGLE_CLIENT_ID`.
4. Không đặt Client Secret hoặc API key lên frontend.

## Stylist AI

- Gemini: đặt `GEMINI_API_KEY`, chọn provider `gemini` trong trang `/admin/ai`, sau đó bật dịch vụ.
- OpenAI: đặt `OPENAI_API_KEY`, chọn provider `openai` trong trang `/admin/ai`, sau đó bật dịch vụ.
- Nội dung trò chuyện chỉ gửi cho AI sau khi khách đồng ý.
- Số đo cơ thể chỉ được gửi khi khách chủ động bật tùy chọn chia sẻ.
- Sản phẩm `men` được gợi ý cho Nam; sản phẩm `women` cho Nữ; sản phẩm `unisex` có thể gợi ý cho cả hai.
- Gợi ý sản phẩm được lưu tạm theo từng cuộc trò chuyện trong phiên trình duyệt.

## Thử đồ 2D

Để bật tính năng try-on:

1. Đặt `FASHN_API_KEY` trong `backend/.env`.
2. Chọn tối đa ba món trong trang Stylist.
3. Tải ảnh người dùng và đồng ý gửi ảnh cho API.
4. Chọn một món duy nhất để tạo ảnh thử đồ.

Không đặt `FASHN_API_KEY` trong biến `VITE_` hoặc mã frontend.

## Bảo mật

- Không commit `.env`, API key, mật khẩu và private key.
- Đổi JWT secret khi triển khai production.
- Sử dụng HTTPS khi triển khai công khai.
- Chỉ cho phép origin frontend cần thiết trong cấu hình CORS/deployment.
- Kiểm tra định kỳ bằng `npm audit`.

## Triển khai

- Build frontend bằng `npm run build`.
- Thư mục build nằm tại `frontend/dist`.
- Chạy Express bằng `node backend/server.js` hoặc tiến trình manager như PM2.
- Cấu hình reverse proxy để route frontend và API cùng domain.
- Cấu hình biến môi trường production trên server, không sao chép `.env` từ máy local.
