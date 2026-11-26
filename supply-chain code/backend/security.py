import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Any

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from backend.database import get_connection


TOKEN_LIFETIME_SECONDS = 8 * 60 * 60
PASSWORD_ITERATIONS = 310_000
bearer_scheme = HTTPBearer(auto_error=False)


def _b64encode(value: bytes) -> str:
    return base64.urlsafe_b64encode(value).rstrip(b"=").decode("ascii")


def _b64decode(value: str) -> bytes:
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


def _token_secret() -> bytes:
    secret = os.environ.get("PHARMACY_AUTH_SECRET")
    if not secret or len(secret) < 32:
        raise RuntimeError("PHARMACY_AUTH_SECRET must contain at least 32 characters.")
    return secret.encode("utf-8")


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    derived = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, PASSWORD_ITERATIONS
    )
    return f"pbkdf2_sha256${PASSWORD_ITERATIONS}${_b64encode(salt)}${_b64encode(derived)}"


def verify_password(password: str, encoded_hash: str) -> bool:
    try:
        algorithm, rounds, salt, expected = encoded_hash.split("$", 3)
        if algorithm != "pbkdf2_sha256":
            return False
        actual = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), _b64decode(salt), int(rounds)
        )
        return hmac.compare_digest(actual, _b64decode(expected))
    except (ValueError, TypeError):
        return False


def create_access_token(user_id: int) -> str:
    now = int(time.time())
    payload = _b64encode(
        json.dumps({"sub": user_id, "iat": now, "exp": now + TOKEN_LIFETIME_SECONDS},
                   separators=(",", ":")).encode("utf-8")
    )
    signature = hmac.new(_token_secret(), payload.encode("ascii"), hashlib.sha256).digest()
    return f"{payload}.{_b64encode(signature)}"


def decode_access_token(token: str) -> dict[str, Any]:
    try:
        payload, signature = token.split(".", 1)
        expected = hmac.new(
            _token_secret(), payload.encode("ascii"), hashlib.sha256
        ).digest()
        if not hmac.compare_digest(expected, _b64decode(signature)):
            raise ValueError("Invalid token signature.")
        data = json.loads(_b64decode(payload))
        if not isinstance(data.get("sub"), int) or int(data.get("exp", 0)) <= int(time.time()):
            raise ValueError("Token has expired or is invalid.")
        return data
    except (ValueError, TypeError, json.JSONDecodeError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> dict[str, Any]:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    claims = decode_access_token(credentials.credentials)
    connection = get_connection()
    try:
        user = connection.execute(
            """
            SELECT user_id, username, name, email, role, store_id, warehouse_id,
                   status, created_at
            FROM app_users WHERE user_id = ?
            """,
            (claims["sub"],),
        ).fetchone()
    finally:
        connection.close()

    if user is None or user["status"] != "ACTIVE":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account is unavailable.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return dict(user)


def require_roles(*roles: str):
    def role_dependency(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
        if user["role"] not in roles:
            raise HTTPException(status_code=403, detail="This role is not authorized for this resource.")
        return user

    return role_dependency


def authorize_store_scope(user: dict[str, Any], store_id: int) -> int:
    if user["role"] == "MANAGER":
        return store_id
    if user["role"] == "STORE" and user["store_id"] == store_id:
        return store_id
    if user["role"] == "STORE":
        raise HTTPException(status_code=403, detail="Access is restricted to your assigned store.")
    raise HTTPException(status_code=403, detail="Store data is not available to this role.")


def authorize_warehouse_scope(user: dict[str, Any], warehouse_id: int) -> int:
    if warehouse_id != 0:
        if user["role"] == "WAREHOUSE":
            raise HTTPException(status_code=403, detail="Access is restricted to your assigned warehouse.")
        raise HTTPException(status_code=404, detail="Warehouse not found.")
    if user["role"] in ("MANAGER", "WAREHOUSE"):
        return warehouse_id
    raise HTTPException(status_code=403, detail="Warehouse data is not available to this role.")
