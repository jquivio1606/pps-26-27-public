"""Fixtures comunes: despierta los servicios de Render antes de las pruebas HTTP."""

from __future__ import annotations

import os
import time

import pytest
import requests

from helpers import API_URL, BASE_URL

WARMUP_RETRIES = int(os.getenv("E2E_WARMUP_RETRIES", "12"))
WARMUP_SLEEP = int(os.getenv("E2E_WARMUP_SLEEP", "5"))


@pytest.fixture(scope="session", autouse=True)
def warm_up() -> None:
    """Espera a que respondan la web y la API (plan free de Render se duerme)."""
    for url in (BASE_URL, f"{API_URL}/health"):
        last_error = None
        for _ in range(WARMUP_RETRIES):
            try:
                response = requests.get(url, timeout=30)
                if response.status_code < 500:
                    break
            except requests.RequestException as exc:
                last_error = exc
            time.sleep(WARMUP_SLEEP)
        else:
            pytest.fail(f"No responde {url}: {last_error}")
