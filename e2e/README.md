# Pruebas contra la API desplegada (HTTP)

Comprobaciones HTTP (sin navegador) contra:

- Web: <https://pps-26-27-front.onrender.com/> (solo se comprueba que responde)
- API: <https://pps-26-27-back.onrender.com>

## Montaje

```bash
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r e2e/requirements.txt
```

## Ejecución

Desde la raíz del repositorio:

```bash
e2e\.venv\Scripts\python.exe -m pytest -c e2e/pytest.ini e2e -q
```

La fixture `warm_up` espera al *cold start* de Render antes de empezar.

## Variables de entorno

| Variable | Por defecto | Uso |
|---|---|---|
| `E2E_BASE_URL` | `https://pps-26-27-front.onrender.com/` | URL de la web |
| `E2E_API_URL` | `https://pps-26-27-back.onrender.com` | URL de la API |
| `E2E_USER/PASS`, `E2E_MANAGER/PASS`, `E2E_ADMIN/PASS` | `user/user123`, `manager/manager123`, `admin/admin123` | Credenciales |
| `E2E_WARMUP_RETRIES`, `E2E_WARMUP_SLEEP` | `12`, `5` | Reintentos del arranque de Render |
| `E2E_CHECK_PROD_LIMITS` | vacío | `1` comprueba el rate limit en producción |

## Qué cubren

`test_api_despliegue.py`: health y documentación, login por roles, 401/403,
paginación y permisos.

`test_anti_ddos.py`: middleware de limitación de tasa (429, `Retry-After`, por IP,
rutas excluidas) y, si se pide, verificación en Render.

Las pruebas de estrés están en `../stress/`.
