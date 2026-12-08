# MÂY Frontend

Giao diện React/Vite cho cửa hàng MÂY.

## Chạy local

```powershell
npm install
Copy-Item .\.env.example .\.env
npm run dev
```

Frontend mặc định chạy tại `http://localhost:5173`.

## Biến môi trường

- `VITE_API_URL`: URL của backend, mặc định là `http://localhost:5000`.
- `VITE_GOOGLE_CLIENT_ID`: Google OAuth Web Client ID, phải trùng với `GOOGLE_CLIENT_ID` ở backend.

Không đặt API key AI, FASHN key hoặc JWT secret trong các biến `VITE_`.

## Kiểm tra

```powershell
npm run lint
npm run build
```

Xem hướng dẫn cài đặt, migration và cấu hình đầy đủ tại [README dự án](../README.md).
