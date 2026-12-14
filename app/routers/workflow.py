from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Header, HTTPException, status

from app.schemas import CheckoutRequest, LoginInput, ProductCreateInput
from app.services.soa_client import (
    ORDER_SERVICE_URL,
    PRODUCT_SERVICE_URL,
    REPORT_SERVICE_URL,
    login_auth_service,
    request_service,
)

router = APIRouter(prefix="/api", tags=["Workflow"])


def extract_token(authorization: Optional[str]) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Vui lòng đăng nhập để lấy JWT token"
        )
    return authorization.split(" ", 1)[1]


@router.post("/login")
async def login(data: LoginInput):
    return await login_auth_service(data.username, data.password)


@router.get("/products")
async def get_products(authorization: Optional[str] = Header(None)):
    token = extract_token(authorization)
    return await request_service("GET", f"{PRODUCT_SERVICE_URL}/products", token=token)


@router.post("/products", status_code=status.HTTP_201_CREATED)
async def create_product(
    data: ProductCreateInput,
    authorization: Optional[str] = Header(None)
):
    token = extract_token(authorization)
    return await request_service(
        "POST",
        f"{PRODUCT_SERVICE_URL}/products",
        token=token,
        json_data=data.model_dump(mode="json")
    )


@router.post("/checkout")
async def checkout_workflow(
    data: CheckoutRequest,
    authorization: Optional[str] = Header(None)
):
    token = extract_token(authorization)
    steps_log = []
    cost_ratio = data.cost_ratio or Decimal("0.70")

    # Buoc 1: Kiem tra ton kho va lay thong tin san pham tu Product Service (8001)
    checked_items = []
    total_order_amount = Decimal("0.00")

    for item in data.items:
        prod = await request_service(
            "GET",
            f"{PRODUCT_SERVICE_URL}/products/{item.product_id}",
            token=token
        )
        available_qty = int(prod.get("quantity", 0))
        if available_qty < item.quantity:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Sản phẩm '{prod.get('name')}' không đủ tồn kho (còn {available_qty}, đặt {item.quantity})"
            )

        unit_price = item.unit_price if item.unit_price is not None else Decimal(str(prod.get("price", "0")))
        line_revenue = unit_price * item.quantity
        total_order_amount += line_revenue

        checked_items.append({
            "product_id": item.product_id,
            "product_name": prod.get("name"),
            "quantity": item.quantity,
            "current_stock": available_qty,
            "unit_price": unit_price,
            "revenue": line_revenue,
        })

    steps_log.append("Kiểm tra thông tin sản phẩm và tồn kho hợp lệ")

    # Buoc 2: Tao don hang moi ben Order Service (8002)
    order_res = await request_service(
        "POST",
        f"{ORDER_SERVICE_URL}/orders",
        token=token,
        json_data={
            "customer_name": data.customer_name,
            "customer_email": data.customer_email,
            "items": []
        }
    )
    order_id = order_res["id"]
    steps_log.append(f"Đã tạo đơn hàng #{order_id}")

    # Buoc 3: Them tung mat hang vao don hang (POST /order_items) & tru ton kho (PUT /products/{id})
    created_items = []
    for item in checked_items:
        order_item_res = await request_service(
            "POST",
            f"{ORDER_SERVICE_URL}/order_items",
            token=token,
            json_data={
                "order_id": order_id,
                "product_id": item["product_id"],
                "quantity": item["quantity"],
                "unit_price": str(item["unit_price"]),
                "product_name": item["product_name"]
            }
        )
        created_items.append(order_item_res)

        new_stock = item["current_stock"] - item["quantity"]
        await request_service(
            "PUT",
            f"{PRODUCT_SERVICE_URL}/products/{item['product_id']}",
            token=token,
            json_data={"quantity": new_stock}
        )

    steps_log.append("Đã thêm sản phẩm vào đơn hàng và cập nhật số lượng tồn kho")

    # Buoc 4: Cap nhat trang thai don hang sau khi thanh toan & van chuyen (PUT /orders/{id})
    completed_order = await request_service(
        "PUT",
        f"{ORDER_SERVICE_URL}/orders/{order_id}",
        token=token,
        json_data={"status": "completed"}
    )
    steps_log.append(f"Đã thanh toán và hoàn tất đơn hàng #{order_id}")

    # Buoc 5: Tao bao cao don hang (POST /reports/orders)
    total_cost = (total_order_amount * cost_ratio).quantize(Decimal("0.01"))
    order_report = await request_service(
        "POST",
        f"{REPORT_SERVICE_URL}/reports/orders",
        token=token,
        json_data={
            "order_id": order_id,
            "total_cost": str(total_cost)
        }
    )
    steps_log.append(f"Đã tạo báo cáo doanh thu cho đơn hàng #{order_report['id']}")

    # Buoc 6: Tao bao cao san pham (POST /reports/products)
    product_reports = []
    for item in checked_items:
        item_cost = (item["revenue"] * cost_ratio).quantize(Decimal("0.01"))
        prod_report = await request_service(
            "POST",
            f"{REPORT_SERVICE_URL}/reports/products",
            token=token,
            json_data={
                "product_id": item["product_id"],
                "total_sold": item["quantity"],
                "revenue": str(item["revenue"]),
                "cost": str(item_cost)
            }
        )
        product_reports.append(prod_report)

    steps_log.append("Đã cập nhật báo cáo thống kê từng sản phẩm")

    return {
        "message": "Hoàn tất quy trình mua hàng và tạo báo cáo!",
        "order": completed_order,
        "order_report": order_report,
        "product_reports": product_reports,
        "steps": steps_log
    }


@router.get("/reports/orders")
async def get_order_reports(authorization: Optional[str] = Header(None)):
    token = extract_token(authorization)
    return await request_service("GET", f"{REPORT_SERVICE_URL}/reports/orders", token=token)


@router.get("/reports/orders/{report_id}")
async def get_order_report_detail(report_id: int, authorization: Optional[str] = Header(None)):
    token = extract_token(authorization)
    return await request_service("GET", f"{REPORT_SERVICE_URL}/reports/orders/{report_id}", token=token)


@router.get("/reports/products")
async def get_product_reports(authorization: Optional[str] = Header(None)):
    token = extract_token(authorization)
    return await request_service("GET", f"{REPORT_SERVICE_URL}/reports/products", token=token)


@router.get("/reports/products/{report_id}")
async def get_product_report_detail(report_id: int, authorization: Optional[str] = Header(None)):
    token = extract_token(authorization)
    return await request_service("GET", f"{REPORT_SERVICE_URL}/reports/products/{report_id}", token=token)
