import hashlib
import os
from typing import Any, Dict, Optional

import httpx
from fastapi import HTTPException, status

AUTH_SERVICE_URL = os.getenv("AUTH_SERVICE_URL", "http://localhost:8000")
PRODUCT_SERVICE_URL = os.getenv("PRODUCT_SERVICE_URL", "http://localhost:8001")
ORDER_SERVICE_URL = os.getenv("ORDER_SERVICE_URL", "http://localhost:8002")
REPORT_SERVICE_URL = os.getenv("REPORT_SERVICE_URL", "http://localhost:8003")


async def request_service(
    method: str,
    url: str,
    token: Optional[str] = None,
    json_data: Optional[Dict[str, Any]] = None
) -> Any:
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.request(method, url, headers=headers, json=json_data)
    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Khong the ket noi den service {url}: {str(exc)}"
        )

    if response.status_code >= 400:
        try:
            err_body = response.json()
            detail = err_body.get("detail", response.text)
        except Exception:
            detail = response.text
        raise HTTPException(status_code=response.status_code, detail=detail)

    return response.json()


async def login_auth_service(username: str, password: str) -> Dict[str, Any]:
    password_md5 = hashlib.md5(password.encode()).hexdigest()
    return await request_service(
        "POST",
        f"{AUTH_SERVICE_URL}/login",
        json_data={"userName": username, "password": password_md5}
    )
