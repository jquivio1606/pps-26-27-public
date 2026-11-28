"""Comprobaciones HTTP rápidas contra la API desplegada (sin navegador).

Complementan a las funcionales con Selenium: validan health, documentación,
autenticación, roles y paginación directamente contra el servicio de Render.
"""

from __future__ import annotations

import pytest
import requests

from helpers import API_URL, api_get, api_token, auth_headers


@pytest.mark.smoke
@pytest.mark.api
def test_health_y_documentacion():
    assert api_get("/health").json() == {"status": "ok"}
    info = api_get("/api").json()
    assert info["docs"] == "/docs" and info["openapi"] == "/openapi.json"
    assert api_get("/docs").status_code == 200
    assert api_get("/openapi.json").json()["info"]["title"].startswith("Cinema API")


@pytest.mark.api
def test_login_y_me_por_roles():
    for role, username in (("user", "user"), ("manager", "manager"), ("admin", "admin")):
        token = api_token(role)
        response = api_get("/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert response.status_code == 200
        assert response.json()["username"] == username
        assert response.json()["role"] == role


@pytest.mark.api
def test_login_invalido_y_sin_token():
    response = requests.post(
        f"{API_URL}/auth/login",
        data={"username": "user", "password": "clave-erronea"},
        timeout=45,
    )
    assert response.status_code == 401
    assert api_get("/auth/me").status_code == 401


@pytest.mark.api
def test_permisos_por_rol():
    user = auth_headers("user")
    manager = auth_headers("manager")
    admin = auth_headers("admin")
    assert api_get("/auth/users", headers=user).status_code == 403
    assert api_get("/auth/users", headers=manager).status_code == 403
    assert api_get("/auth/users", headers=admin).status_code == 200
    assert api_get("/stats/dashboard", headers=user).status_code == 403
    assert api_get("/stats/dashboard", headers=manager).status_code == 200
    assert api_get("/stats/system", headers=admin).status_code == 200


@pytest.mark.api
def test_paginacion_de_catalogo():
    page = api_get("/movies?page=1&size=8").json()
    assert page["page"] == 1 and page["size"] == 8
    assert len(page["items"]) <= 8
    assert page["total"] >= 1
    if page["has_next"]:
        second = api_get("/movies?page=2&size=8").json()
        assert second["page"] == 2 and second["has_prev"]
        assert {m["id"] for m in page["items"]}.isdisjoint({m["id"] for m in second["items"]})
    assert api_get("/movies?page=1&size=101").status_code == 422
