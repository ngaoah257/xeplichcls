# Deployment Guide: Vercel & Supabase

## 1. Supabase Setup (Cấu hình Cơ sở dữ liệu)

### Bước 1: Lấy thông tin kết nối
1. Đăng nhập vào [Supabase Dashboard](https://supabase.com/dashboard).
2. Chọn project của bạn.
3. Vào **Project Settings** (biểu tượng bánh răng) -> **API**.
4. Copy `Project URL` và `anon` `public` key.


### Bước 2: Chạy lệnh tạo bảng (SQL Editor)
1. Trong Supabase Dashboard, đi tới **SQL Editor** (biểu tượng thứ 2 từ trên xuống bên trái).
2. Click **New query**.
3. Copy toàn bộ nội dung từ file `supabase_setup.sql` trong dự án và paste vào cửa sổ SQL.
4. Click **Run**.
5. *Lưu ý*: Nếu bảng đã tồn tại, các lệnh này sẽ không gây lỗi (nhờ `IF NOT EXISTS`), nhưng nếu cấu trúc cũ khác cấu trúc mới, bạn có thể cần điều chỉnh thủ công.

---

## 2. Vercel Deployment

### Bước 1: Cài đặt Vercel CLI (Nếu chưa có)
Nếu bạn chưa cài Vercel CLI, mở terminal và chạy:
```bash
npm i -g vercel
```

### Bước 2: Deploy
1. Tại thư mục dự án, chạy lệnh:
   ```bash
   vercel login
   ```
   (Làm theo hướng dẫn để đăng nhập).

2. Chạy lệnh deploy:
   ```bash
   vercel
   ```
   - Set up and deploy? **Y**
   - Which scope? (Chọn tài khoản của bạn)
   - Link to existing project? **N** (hoặc Y nếu đã tạo project rỗng trên web)
   - Project name? (Mặc định hoặc đặt tên mới)
   - In which directory is your code located? **./**
   - Want to modify these settings? **N** (Vercel sẽ tự phát hiện Vite).

### Bước 3: Cấu hình biến môi trường (Environment Variables)
Khi deploy xong lần đầu, app có thể chưa chạy được do thiếu biến môi trường Supabase.

1. Vào [Vercel Dashboard](https://vercel.com/dashboard).
2. Chọn project vừa deploy.
3. Vào **Settings** -> **Environment Variables**.
4. Thêm 2 biến sau (lấy từ bước Supabase Setup):
   - Key: `VITE_SUPABASE_URL`
     Value: `URL của bạn`
   - Key: `VITE_SUPABASE_ANON_KEY`
     Value: `Key anon của bạn`
   - Key: `VITE_GEMINI_API_KEY`
     Value: `Key Gemini của bạn`
5. Lưu lại.

### Bước 4: Redeploy
Sau khi thêm biến môi trường, bạn cần redeploy để áp dụng:

- Vào tab **Deployments** trên Vercel Dashboard.
- Chọn deployment gần nhất -> Bấm dấu 3 chấm -> **Redeploy**.
- Hoặc chạy lại lệnh `vercel --prod` từ terminal.

---

## Kiểm tra
Truy cập đường link Vercel cung cấp (ví dụ: `https://medlink-cls.vercel.app`) và kiểm tra chức năng.
