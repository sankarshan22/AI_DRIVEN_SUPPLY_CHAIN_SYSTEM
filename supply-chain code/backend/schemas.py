from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class LoginRequest(StrictModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=256)


class PasswordChangeRequest(StrictModel):
    current_password: str = Field(min_length=1, max_length=256)
    new_password: str = Field(min_length=12, max_length=256)


class UserCreate(StrictModel):
    username: str = Field(min_length=1, max_length=100)
    name: str = Field(min_length=1, max_length=200)
    email: EmailStr
    password: str = Field(min_length=12, max_length=256)
    role: Literal["MANAGER", "STORE", "WAREHOUSE"]
    store_id: int | None = None
    warehouse_id: int | None = None
    status: Literal["ACTIVE", "INACTIVE"] = "ACTIVE"

    @model_validator(mode="after")
    def validate_scope(self):
        if self.role == "MANAGER" and (self.store_id is not None or self.warehouse_id is not None):
            raise ValueError("Manager accounts cannot have a facility assignment.")
        if self.role == "STORE" and (self.store_id is None or self.warehouse_id is not None):
            raise ValueError("Store accounts require a store_id and cannot have a warehouse_id.")
        if self.role == "WAREHOUSE" and (self.store_id is not None or self.warehouse_id != 0):
            raise ValueError("Warehouse accounts must be assigned to warehouse_id 0.")
        return self


class UserUpdate(StrictModel):
    name: str = Field(min_length=1, max_length=200)
    email: EmailStr
    role: Literal["MANAGER", "STORE", "WAREHOUSE"]
    store_id: int | None = None
    warehouse_id: int | None = None
    status: Literal["ACTIVE", "INACTIVE"] = "ACTIVE"

    @model_validator(mode="after")
    def validate_scope(self):
        if self.role == "MANAGER" and (self.store_id is not None or self.warehouse_id is not None):
            raise ValueError("Manager accounts cannot have a facility assignment.")
        if self.role == "STORE" and (self.store_id is None or self.warehouse_id is not None):
            raise ValueError("Store accounts require a store_id and cannot have a warehouse_id.")
        if self.role == "WAREHOUSE" and (self.store_id is not None or self.warehouse_id != 0):
            raise ValueError("Warehouse accounts must be assigned to warehouse_id 0.")
        return self


class StoreUpdate(StrictModel):
    name: str = Field(min_length=1, max_length=200)
    address: str = Field(max_length=500)
    phone: str = Field(max_length=50)
    manager_name: str = Field(max_length=200)


class MedicineCreate(StrictModel):
    medicine_name: str = Field(min_length=1, max_length=200)
    unit_price: float = Field(ge=0)
    tablets_per_strip: int | None = Field(default=None, gt=0)


class MedicineUpdate(StrictModel):
    medicine_name: str | None = Field(default=None, min_length=1, max_length=200)
    unit_price: float | None = Field(default=None, ge=0)
    tablets_per_strip: int | None = Field(default=None, gt=0)


class SaleItem(StrictModel):
    medicine_id: int = Field(gt=0)
    quantity: float = Field(gt=0, le=1_000_000)


class SaleCreate(StrictModel):
    store_id: int | None = Field(default=None, gt=0)
    items: list[SaleItem] = Field(min_length=1, max_length=100)


