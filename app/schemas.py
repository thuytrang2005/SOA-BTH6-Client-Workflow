from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel, Field


class LoginInput(BaseModel):
    username: str
    password: str


class CartItemInput(BaseModel):
    product_id: int
    quantity: int = Field(..., gt=0)
    unit_price: Optional[Decimal] = None


class CheckoutRequest(BaseModel):
    customer_name: str = Field(..., min_length=1, max_length=255)
    customer_email: str = Field(..., min_length=1, max_length=255)
    items: List[CartItemInput] = Field(..., min_length=1)
    cost_ratio: Optional[Decimal] = Decimal("0.70")


class ProductCreateInput(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = ""
    price: Decimal = Field(..., ge=0)
    quantity: int = Field(..., ge=0)
