# Work Hub (MVP)
1. `cp .env.example .env` rồi điền giá trị.
2. `docker compose up -d --build`
3. Tạo tài khoản (lặp cho từng người): `docker compose exec web python -m app.main adduser giang`
4. Mở http://127.0.0.1:8000
5. Listener (Node 18+): `cd listener && npm install && INBOUND_SECRET=... SERVICE=VFS npm start`, quét mã QR (qr.png) bằng nick hỗ trợ.
   S-Defender: chạy thêm một listener với nick khác và `SERVICE=SDF`.
6. Vào "Kênh tin nhắn" bật các nhóm cần theo dõi. Tin riêng được bật sẵn.

Lưu ý: zca-js là thư viện không chính thức, nick có thể bị khóa. Đăng nhập web dùng Basic Auth,
nên bắt buộc đặt sau HTTPS (hoặc VPN) trước khi cho 10 người truy cập từ xa.

## Nối bot n8n
1. Vào "Bot và log", thêm bot, chép khóa.
2. Cuối workflow thêm node HTTP Request: POST `https://<địa-chỉ-app>/api/bots/events`,
   header `x-bot-key: <khóa>`, JSON `{"level":"ok"}`.
3. Tạo một workflow có node Error Trigger, gửi `{"level":"error","message":"..."}` cùng khóa,
   rồi chọn nó làm Error Workflow của workflow chính.
4. Bot chỉ chạy khi có tin thì để "phút" bằng 0, nếu không sẽ báo mất tín hiệu nhầm.

n8n ở máy khác không gọi được 127.0.0.1: cần đặt app sau HTTPS hoặc VPN.
