# BTH6 - Client & Kết nối quy trình bán hàng SOA

Bài thực hành 6 môn SOA - Kết nối quy trình mua hàng, thanh toán và thống kê báo cáo qua các dịch vụ đã xây dựng (FastAPI + HTML/CSS/JS).

## Kiến trúc hệ thống

- Client Workflow (BTH6): port `8004` (Giao diện Web + API điều phối quy trình)
- Reporting Service (BTH5): port `8003`, DB `reports.db`
- Order Service (BTH4): port `8002`, DB `orders.db`
- Product Service (BTH3): port `8001`, DB `products.db`
- Auth Service (BTH2): port `8000`, DB `users.db`

## Quy trình kết nối

1. Đăng nhập lấy JWT token (`POST /login` - port 8000)
2. Xem danh sách sản phẩm (`GET /products` - port 8001)
3. Tạo đơn hàng (`POST /orders` - port 8002)
4. Thêm chi tiết mặt hàng (`POST /order_items` - port 8002) và cập nhật tồn kho (`PUT /products/{id}` - port 8001)
5. Cập nhật trạng thái đơn hàng `completed` (`PUT /orders/{id}` - port 8002)
6. Tạo báo cáo đơn hàng (`POST /reports/orders` - port 8003) và báo cáo sản phẩm (`POST /reports/products` - port 8003)
7. Xem thống kê bán hàng (`GET /reports/orders`, `GET /reports/products` - port 8003)

## Cài đặt và chạy

```bash
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --port 8004 --reload
```

Truy cập giao diện web tại: `http://localhost:8004`
Hoặc kiểm thử API tại: `http://localhost:8004/docs`
