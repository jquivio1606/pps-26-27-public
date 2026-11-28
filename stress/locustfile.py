"""Escenarios de carga y estrés para la API del cine con Locust.

Por defecto apunta a LOCAL (http://127.0.0.1:8000). Para producción hay que
explicitarlo con ``STRESS_HOST`` y NO se permite el escenario flood salvo que se
ponga también ``ALLOW_PROD_FLOOD=1`` (ver ``FloodUser.on_start``).

Ejecución:

    # Navegación normal contra el servidor local
    locust -f stress/locustfile.py BrowsingUser StaffUser --host=http://127.0.0.1:8000

    # Estrés / flood SOLO local (se elige la clase explícitamente)
    locust -f stress/locustfile.py FloodUser --host=http://127.0.0.1:8000 \
        --users 50 --spawn-rate 5 --run-time 2m --headless

    # Smoke muy suave contra producción (1 usuario, sin flood)
    locust -f stress/locustfile.py BrowsingUser --host=https://pps-26-27-back.onrender.com \
        --users 1 --spawn-rate 1 --run-time 1m --headless
"""

from __future__ import annotations

import os
import random

from locust import HttpUser, between, task, tag

HOST = os.getenv("STRESS_HOST", "http://127.0.0.1:8000")
PRODUCTION = "onrender.com" in HOST
ALLOW_PROD_FLOOD = os.getenv("ALLOW_PROD_FLOOD", "0") == "1"

USERS = {
    "user": (os.getenv("STRESS_USER", "user"), os.getenv("STRESS_USER_PASS", "user123")),
    "manager": (os.getenv("STRESS_MANAGER", "manager"), os.getenv("STRESS_MANAGER_PASS", "manager123")),
}


class BrowsingUser(HttpUser):
    """Usuario realista: navega el catálogo y consulta sus entradas."""

    host = HOST
    wait_time = between(1, 3)
    weight = 3

    def on_start(self) -> None:
        username, password = USERS["user"]
        response = self.client.post(
            "/auth/login",
            data={"username": username, "password": password},
            name="/auth/login (válido)",
        )
        self.token = response.json().get("access_token") if response.status_code == 200 else None

    @tag("smoke", "browse")
    @task(2)
    def health(self) -> None:
        self.client.get("/health", name="/health")

    @tag("browse")
    @task(4)
    def cartelera(self) -> None:
        self.client.get("/movies?page=1&size=8", name="/movies (paginado)")

    @tag("browse")
    @task(3)
    def funciones(self) -> None:
        self.client.get("/showtimes?page=1&size=6", name="/showtimes (paginado)")

    @tag("browse")
    @task(1)
    def mis_entradas(self) -> None:
        headers = {"Authorization": f"Bearer {self.token}"} if self.token else {}
        self.client.get("/tickets?page=1&size=6", headers=headers, name="/tickets (propios)")


class StaffUser(HttpUser):
    """Personal: consulta el panel y las entradas de todos."""

    host = HOST
    wait_time = between(2, 5)
    weight = 1

    @tag("browse")
    @task
    def dashboard(self) -> None:
        username, password = USERS["manager"]
        response = self.client.post(
            "/auth/login", data={"username": username, "password": password}, name="/auth/login"
        )
        if response.status_code != 200:
            return
        token = response.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        self.client.get("/stats/dashboard", headers=headers, name="/stats/dashboard")
        self.client.get(
            "/tickets?scope=all&page=1&size=10", headers=headers, name="/tickets (todos)"
        )


class FloodUser(HttpUser):
    """Simula un pico de peticiones y fuerza bruta de login.

    Las respuestas 429 se cuentan como éxito: significan que el rate limit está
    frenando el ataque. Se bloquea su uso contra Render salvo autorización
    explícita para no derribar el despliegue del profesor.
    """

    host = HOST
    wait_time = between(0.01, 0.15)
    # No se selecciona automáticamente: se lanza con `locust -f ... FloodUser`.

    def on_start(self) -> None:
        if PRODUCTION and not ALLOW_PROD_FLOOD:
            raise RuntimeError(
                "Flood contra producción bloqueado. Usa el servidor local o "
                "define ALLOW_PROD_FLOOD=1 si es un entorno de prueba propio."
            )

    def _check(self, response, expected: int = 200) -> None:
        if response.status_code == 429:
            response.success()
        elif response.status_code == expected:
            response.success()
        else:
            response.failure(f"HTTP {response.status_code}: {response.text[:120]}")

    @tag("flood")
    @task(4)
    def flood_health(self) -> None:
        with self.client.get("/health", name="FLOOD /health", catch_response=True) as r:
            self._check(r)

    @tag("flood")
    @task(3)
    def flood_catalogo(self) -> None:
        with self.client.get("/movies?page=1&size=8", name="FLOOD /movies", catch_response=True) as r:
            self._check(r)

    @tag("flood")
    @task(2)
    def fuerza_bruta_login(self) -> None:
        password = random.choice(["123456", "password", "admin123", "qwerty", "letmein"])
        with self.client.post(
            "/auth/login",
            data={"username": "user", "password": password},
            name="FLOOD /auth/login (credenciales malas)",
            catch_response=True,
        ) as r:
            # 401 = la API rechaza la credencial; 429 = rate limit activo.
            self._check(r, expected=401)
