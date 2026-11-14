# Kate Coffee trên Vercel

Trang khách đặt bàn ở `/`. Chủ quán và nhân viên đăng nhập ở `/quan-ly/`. Cả hai dùng cùng cơ sở dữ liệu Neon PostgreSQL. Bản triển khai bắt đầu với danh mục bàn và menu mẫu, không kèm dữ liệu khách lưu trên máy.

1. Giải nén, đưa thư mục dự án lên kho Git riêng hoặc mở terminal tại thư mục và đăng nhập bằng `npx vercel login`. Tạo hoặc liên kết dự án Vercel bằng `npx vercel link`.
2. Kết nối Neon với dự án trên Vercel, chạy nội dung `schema.sql` trong Neon SQL Editor, rồi kiểm tra môi trường Production có `DATABASE_URL` hoặc `POSTGRES_URL`.
3. Trong Vercel → Project → Settings → Environment Variables, đặt ba biến Production: `KATE_OWNER_PASSWORD`, `KATE_STAFF_PASSWORD`, `KATE_SESSION_SECRET`. Dùng hai mật khẩu mạnh riêng biệt và một chuỗi bí mật ngẫu nhiên dài ít nhất 32 ký tự cho phiên đăng nhập. Giữ các giá trị trong Vercel, không đưa vào Git.
4. Chạy `npx vercel --prod`. Mở URL Vercel trả về để thử đặt bàn, tra cứu và đăng nhập quản lý. Tên tài khoản là `chuquan` và `nhanvien`, mật khẩu là giá trị đã đặt ở bước 3.

Khách tra cứu bằng mã đặt bàn và số điện thoại. Tệp SQLite trên máy không nằm trong gói triển khai.

- [Vercel Functions cho Node.js](https://vercel.com/docs/functions/runtimes/node-js)
- [Chuyển tiếp tuyến trên Vercel](https://vercel.com/docs/routing/rewrites)
