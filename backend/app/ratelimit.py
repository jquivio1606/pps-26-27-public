"""Limitación de tasa (rate limiting) opcional para la API.

Se activa solo si ``RATE_LIMIT_PER_MINUTE`` es mayor que 0. Por defecto está
desactivada para no alterar las 132 pruebas existentes ni el uso normal desde
Postman. En producción se puede activar desde el Dashboard de Render añadiendo,
por ejemplo, ``RATE_LIMIT_PER_MINUTE=120``.

Es una protección básica contra floods y fuerza bruta: ventana deslizante en
memoria por dirección IP. No sustituye a un WAF o a un límite en el proxy, pero
sí permite detectar y frenar picos anómalos y serve para las pruebas anti-DDoS.
"""

from __future__ import annotations

import os
import threading
import time
from collections import defaultdict, deque

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

# Leído al importar el módulo: Render inyecta las variables antes de arrancar.
RATE_LIMIT_PER_MINUTE = int(os.getenv("RATE_LIMIT_PER_MINUTE", "0"))
RATE_LIMIT_WINDOW = int(os.getenv("RATE_LIMIT_WINDOW", "60"))

# Rutas protegidas. Los archivos estáticos y la documentación quedan fuera.
PROTECTED_PREFIXES = ("/auth", "/movies", "/showtimes", "/tickets", "/stats", "/health", "/api")


def client_ip(request: Request) -> str:
    """IP del cliente, teniendo en cuenta el proxy de Render.

    Render rellena ``X-Forwarded-For``; si la petición llega directamente se usa
    ``request.client.host``. Se toma solo la primera IP de la cabecera.
    """
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Devuelve 429 cuando se superan ``max_requests`` en ``window`` segundos."""

    def __init__(
        self,
        app,
        max_requests: int = RATE_LIMIT_PER_MINUTE,
        window: int = RATE_LIMIT_WINDOW,
    ) -> None:
        super().__init__(app)
        self.max_requests = max_requests
        self.window = window
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    async def dispatch(self, request: Request, call_next):
        if self.max_requests <= 0 or not request.url.path.startswith(PROTECTED_PREFIXES):
            return await call_next(request)

        key = client_ip(request)
        now = time.monotonic()
        with self._lock:
            hits = self._hits[key]
            while hits and now - hits[0] >= self.window:
                hits.popleft()

            if len(hits) >= self.max_requests:
                retry_after = max(1, int(self.window - (now - hits[0])) + 1)
                return JSONResponse(
                    status_code=429,
                    content={
                        "detail": "Demasiadas peticiones. Inténtalo de nuevo en unos segundos."
                    },
                    headers={
                        "Retry-After": str(retry_after),
                        "X-RateLimit-Limit": str(self.max_requests),
                        "X-RateLimit-Remaining": "0",
                    },
                )

            hits.append(now)
            remaining = self.max_requests - len(hits)

        response = await call_next(request)
        response.headers["X-RateLimit-Limit"] = str(self.max_requests)
        response.headers["X-RateLimit-Remaining"] = str(remaining)
        return response
