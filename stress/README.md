# Pruebas de estrés y rendimiento (Locust)

Locust porque es Python, como el backend, y permite separar escenarios con tags.

## Instalación

```bash
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r stress/requirements.txt
```

Escenarios definidos en `stress/locustfile.py`:

| Clase | Escenario | Destino |
|---|---|---|
| `BrowsingUser` | health, login, cartelera, funciones, entradas | local o producción (1 usuario) |
| `StaffUser` | dashboard y entradas de todos | local (o producción con pocos usuarios) |
| `FloodUser` | picos rápidos, fuerza bruta de login | **solo local** por defecto |

Selecciona la clase como argumento posicional: `locust -f stress/locustfile.py FloodUser`.

## 1. Carga normal contra el despliegue local

Arranca el backend en local con la limitación activada:

```powershell
$env:RATE_LIMIT_PER_MINUTE="300"
cd backend
..\e2e\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

En otra terminal:

```powershell
cd ..
e2e\.venv\Scripts\python.exe -m locust -f stress/locustfile.py BrowsingUser StaffUser --host=http://127.0.0.1:8000
```

Abre <http://localhost:8089> y elige usuarios y *spawn rate*.

## 2. Estrés / anti-DDoS SOLO en local

```powershell
e2e\.venv\Scripts\python.exe -m locust -f stress/locustfile.py FloodUser --host=http://127.0.0.1:8000 --users 50 --spawn-rate 5 --run-time 2m --headless
```

Las respuestas `429` se cuentan como éxito: significan que el rate limit está
frenando el flood. Sin limitación activada verás latencias y fallos.

## 3. Smoke suave contra producción

```powershell
e2e\.venv\Scripts\python.exe -m locust -f stress/locustfile.py BrowsingUser --host=https://pps-26-27-back.onrender.com --users 1 --spawn-rate 1 --run-time 1m --headless
```

**Reglas:** máximo 1-2 usuarios en Render (plan free, se duerme y comparte CPU).
El tag `flood` está bloqueado contra `onrender.com` a menos que se defina
`ALLOW_PROD_FLOOD=1`; no lo hagas sobre el despliegue del profesor.

## Métricas a mirar

- **RPS** y latencia media/p95 (pestaña *Statistics* o salida `--headless`).
- **% de fallos**: 429 cuenta como correcto en flood (protección activa), 5xx no.
- Compara `RATE_LIMIT_PER_MINUTE=0` vs `300` para ver el efecto de la protección.
Las cabeceras `X-RateLimit-Limit` / `X-RateLimit-Remaining` aparecen en las
respuestas de las rutas API cuando el límite está activo.

## Activar la protección en Render

Dashboard del servicio → *Environment* → añadir:

```
RATE_LIMIT_PER_MINUTE = 120
RATE_LIMIT_WINDOW = 60
```

Luego `pytest -c e2e/pytest.ini e2e -m antiddos` con
`E2E_CHECK_PROD_LIMITS=1` verifica que las cabeceras aparecen.
