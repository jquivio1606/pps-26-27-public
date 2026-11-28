import { defineConfig } from "cypress";

const BASE_URL = process.env.CYPRESS_BASE_URL || "https://pps-26-27-front.onrender.com";
const API_URL = process.env.CYPRESS_API_URL || "https://pps-26-27-back.onrender.com";
// Por defecto las pruebas que crean entradas se ejecutan y se limpian.
const ALLOW_WRITES = process.env.CYPRESS_ALLOW_WRITES !== "0";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function responde(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(url, { signal: controller.signal, redirect: "follow" });
    return res.status < 500;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

export default defineConfig({
  // Valores públicos legibles de forma síncrona con Cypress.expose().
  expose: {
    apiUrl: API_URL,
    allowWrites: ALLOW_WRITES,
  },
  e2e: {
    // Web desplegada; se puede cambiar con CYPRESS_BASE_URL.
    baseUrl: BASE_URL,
    specPattern: "cypress/e2e/**/*.cy.js",
    supportFile: "cypress/support/e2e.js",

    // Render (plan free) se duerme: timeouts generosos y reintentos.
    defaultCommandTimeout: 10000,
    pageLoadTimeout: 120000,
    requestTimeout: 45000,
    responseTimeout: 45000,
    retries: { runMode: 1, openMode: 0 },

    // El front llama a otro origen (back.onrender.com); Cypress no debe bloquearlo.
    chromeWebSecurity: false,
    // Los vídeos no aportan a la entrega; solo capturas si falla un test.
    video: false,
    screenshotOnRunFailure: true,

    // Credenciales: se leen dentro de los tests con cy.env(), no se exponen.
    env: {
      credentials: {
        user: {
          username: process.env.CYPRESS_USER || "user",
          password: process.env.CYPRESS_USER_PASS || "user123",
        },
        manager: {
          username: process.env.CYPRESS_MANAGER || "manager",
          password: process.env.CYPRESS_MANAGER_PASS || "manager123",
        },
        admin: {
          username: process.env.CYPRESS_ADMIN || "admin",
          password: process.env.CYPRESS_ADMIN_PASS || "admin123",
        },
      },
    },

    setupNodeEvents(on, config) {
      on("task", {
        async warmUp() {
          for (const url of [config.baseUrl, `${API_URL}/health`]) {
            let ok = false;
            for (let intento = 0; intento < 12; intento++) {
              if (await responde(url)) {
                ok = true;
                break;
              }
              await sleep(5000);
            }
            if (!ok) throw new Error(`No responde ${url} tras 12 intentos`);
          }
          return null;
        },
      });
      return config;
    },
  },
});
