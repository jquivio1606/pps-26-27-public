"""Pruebas de la protección anti-DDoS (limitación de tasa).

El middleware de ``backend/app/ratelimit.py`` está desactivado por defecto y se
activa con ``RATE_LIMIT_PER_MINUTE>0``. Estos tests lo comprueban de forma local
y, si se pide explícitamente, verifican que el despliegue lo tiene activado.

    pytest -m antiddos
    E2E_CHECK_PROD_LIMITS=1 pytest -m antiddos
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from helpers import api_get

BACKEND_DIR = Path(__file__).resolve().parents[1] / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from app.ratelimit import RATE_LIMIT_PER_MINUTE, RateLimitMiddleware  # noqa: E402


def _limited_app(limit: int) -> TestClient:
    app = FastAPI()
    app.add_middleware(RateLimitMiddleware, max_requests=limit, window=60)

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return TestClient(app)


@pytest.mark.antiddos
def test_limite_devuelve_429_con_retry_after():
    client = _limited_app(3)
    for _ in range(3):
        assert client.get("/health").status_code == 200

    response = client.get("/health")
    assert response.status_code == 429
    assert response.json()["detail"].startswith("Demasiadas peticiones")
    assert int(response.headers["Retry-After"]) >= 1
    assert response.headers["X-RateLimit-Limit"] == "3"
    assert response.headers["X-RateLimit-Remaining"] == "0"


@pytest.mark.antiddos
def test_contador_es_por_ip_y_no_afecta_a_documentacion():
    client = _limited_app(2)
    for _ in range(5):
        assert client.get("/docs").status_code == 200  # ruta excluida

    for _ in range(2):
        assert client.get("/health", headers={"X-Forwarded-For": "203.0.113.7"}).status_code == 200
    assert client.get("/health", headers={"X-Forwarded-For": "203.0.113.7"}).status_code == 429
    assert client.get("/health", headers={"X-Forwarded-For": "203.0.113.8"}).status_code == 200


@pytest.mark.antiddos
def test_limite_a_cero_desactiva_la_proteccion():
    client = _limited_app(0)
    for _ in range(20):
        assert client.get("/health").status_code == 200
    assert RATE_LIMIT_PER_MINUTE == int(os.getenv("RATE_LIMIT_PER_MINUTE", "0"))


@pytest.mark.antiddos
@pytest.mark.skipif(
    not os.getenv("E2E_CHECK_PROD_LIMITS"),
    reason="Se necesita E2E_CHECK_PROD_LIMITS=1 para consultar el despliegue",
)
def test_produccion_tiene_rate_limit_activo():
    """Solo se ejecuta si se pide: exige configurar la variable en Render."""
    response = api_get("/health")
    assert "X-RateLimit-Limit" in response.headers, (
        "Falta la protección anti-DDoS: configura RATE_LIMIT_PER_MINUTE en Render"
    )
    assert int(response.headers["X-RateLimit-Limit"]) > 0
