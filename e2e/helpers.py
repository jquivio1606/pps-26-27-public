"""Utilidades HTTP para las pruebas contra la API desplegada."""

from __future__ import annotations

import os

import requests

BASE_URL = os.getenv("E2E_BASE_URL", "https://pps-26-27-front.onrender.com/").rstrip("/") + "/"
API_URL = os.getenv("E2E_API_URL", "https://pps-26-27-back.onrender.com").rstrip("/")

USERS = {
    "user": (os.getenv("E2E_USER", "user"), os.getenv("E2E_USER_PASS", "user123")),
    "manager": (os.getenv("E2E_MANAGER", "manager"), os.getenv("E2E_MANAGER_PASS", "manager123")),
    "admin": (os.getenv("E2E_ADMIN", "admin"), os.getenv("E2E_ADMIN_PASS", "admin123")),
}

HTTP_TIMEOUT = 45


def api_token(role: str = "user") -> str:
    username, password = USERS[role]
    response = requests.post(
        f"{API_URL}/auth/login",
        data={"username": username, "password": password},
        timeout=HTTP_TIMEOUT,
    )
    response.raise_for_status()
    return response.json()["access_token"]


def auth_headers(role: str = "user") -> dict[str, str]:
    return {"Authorization": f"Bearer {api_token(role)}"}


def api_get(path: str, **kwargs) -> requests.Response:
    return requests.get(f"{API_URL}{path}", timeout=HTTP_TIMEOUT, **kwargs)
