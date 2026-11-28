# Pruebas funcionales de la web desplegada (Cypress)

Ejercitan la web real de Render con un navegador y comprueban los flujos
completos de la interfaz. La web llama a la API de `pps-26-27-back.onrender.com`.

## Instalación

```bash
cd frontend
npm install
npx cypress verify
```

Si tu npm bloquea los scripts de instalación (aviso `install-scripts`), ejecuta
`npm install-scripts approve cypress`, `npm install-scripts approve esbuild` y
`npm rebuild cypress` antes de `npx cypress verify`.

## Ejecución

Con el servidor desplegado (no hace falta arrancar nada en local):

```bash
# Headless, contra la URL de Render
npm run e2e:run

# Interactivo (Cypress Open)
npm run e2e:open

# Solo los tests que no escriben datos
CYPRESS_ALLOW_WRITES=0 npm run e2e:run   # en PowerShell: $env:CYPRESS_ALLOW_WRITES="0"
```

Otras variables:

| Variable | Por defecto |
|---|---|
| `CYPRESS_BASE_URL` | `https://pps-26-27-front.onrender.com` |
| `CYPRESS_API_URL` | `https://pps-26-27-back.onrender.com` |
| `CYPRESS_USER` / `CYPRESS_USER_PASS` | `user` / `user123` |
| `CYPRESS_MANAGER` / `CYPRESS_MANAGER_PASS` | `manager` / `manager123` |
| `CYPRESS_ADMIN` / `CYPRESS_ADMIN_PASS` | `admin` / `admin123` |
| `CYPRESS_ALLOW_WRITES` | `1` (las pruebas que crean entradas las limpian) |

## Estructura

- `cypress.config.js`: `baseUrl`, timeouts largos por el *cold start* de Render,
  tarea `warmUp` que espera a que respondan web y API, valores públicos en
  `expose` (`Cypress.expose()`) y credenciales en `env` (`cy.env()`, Cypress 16).
- `cypress/support/commands.js`: comandos de navegación/autenticación (`openRoute`,
  `loginUI`, `logoutUI`, `toast`, `apiLogin`) y de datos desechables
  (`createTicket`, `deleteTicket`, `openFirstBooking`, `createMovieApi`,
  `deleteMovieApi`, `createShowtimeApi`, `deleteShowtimeApi`, `createUserApi`,
  `deleteUserApi`, `findMovieByTitle`, `findShowtimeByRoom`).
- `cypress/e2e/01_cartelera.cy.js` (3): carga, filtro de funciones y paginación.
- `cypress/e2e/02_autenticacion.cy.js` (6): login/logout, error de login, menús
  por rol (`user`/`manager`/`admin`) y ruta protegida.
- `cypress/e2e/03_compra_entradas.cy.js` (3): modal de película, compra completa
  desde la UI, verificación en «Mis entradas» y butaca ocupada.
- `cypress/e2e/04_gestion_entradas.cy.js` (1): búsqueda y cancelación por
  personal con `window.confirm`, comprobando que la butaca se libera.
- `cypress/e2e/05_registro_y_sesion.cy.js` (6): pistas demo y OAuth, pestañas
  del modal, error de login, registro, nombre duplicado y compra pendiente que
  se reanuda tras iniciar sesión.
- `cypress/e2e/06_paneles_y_accesos.cy.js` (7): KPI y tablas del dashboard,
  datos del sistema, guardias de rutas (anónimo y jefe), ruta inexistente y
  navegación entre pestañas de administración.
- `cypress/e2e/07_catalogo_admin.cy.js` (4): paginación 5/10, alta/edición/borrado
  de película, alta/borrado de función y rechazo a borrar película con ventas.
- `cypress/e2e/08_usuarios_admin.cy.js` (5): listado y cuenta propia, cambio de
  rol, restablecimiento de contraseña, validación de contraseñas y borrado.
- `cypress/e2e/09_detalles_ui.cy.js` (7): ficha por teclado, leyenda y resumen
  de butacas, aviso de máximo, paginación de funciones, estado vacío, cierre de
  avisos y menú móvil/enlaces del pie.

**Total: 9 ficheros, 42 pruebas.** Las pruebas que escriben crean datos con
prefijo `E2E-`/`e2e_` y los borran en `afterEach` (incluso si fallan): entradas,
películas, funciones y usuarios, con token de manager/admin según corresponda.
El borrado de una película se limpia después de cancelar sus entradas. Los
vídeos están desactivados (`video: false`); solo se guardan capturas en
`cypress/screenshots` cuando falla un test.
