/// <reference types="cypress" />

const itWrite = Cypress.expose("allowWrites") ? it : it.skip;
const api = () => Cypress.expose("apiUrl").replace(/\/$/, "");

function openAuth(tab = "login") {
  cy.openRoute("/#/");
  cy.get(".ca-header-actions button").click();
  if (tab === "register") {
    cy.get(".modal.show .ca-tabs button").contains("Registrarse").click();
  }
}

describe("Registro y sesión", () => {
  let createdUserId = null;

  afterEach(() => {
    if (createdUserId) {
      cy.deleteUserApi(createdUserId);
      createdUserId = null;
    }
  });

  it("muestra las credenciales de prueba y el acceso OAuth", () => {
    openAuth();
    cy.get(".modal.show p.ca-hint code").should("contain.text", "admin / admin123");
    cy.get(".modal.show p.ca-hint code").should("contain.text", "user / user123");
    cy.get('.modal.show a[href$="/auth/github"]').should("contain.text", "Iniciar sesión con GitHub");
    cy.get(".modal.show button[type='submit']").should("have.text", "Entrar");
  });

  it("alterna entre las pestañas Iniciar sesión y Registrarse", () => {
    openAuth();
    cy.get(".modal.show .ca-tabs button").contains("Iniciar sesión").should("have.class", "active");
    cy.get(".modal.show input[placeholder='admin']").should("exist");

    cy.get(".modal.show .ca-tabs button").contains("Registrarse").click();
    cy.get(".modal.show .ca-tabs button").contains("Registrarse").should("have.class", "active");
    cy.get(".modal.show input[placeholder='tu_usuario']").should("exist");
    cy.get(".modal.show input[placeholder='tu@email.com']").should("exist");
    cy.get(".modal.show input[placeholder='mínimo 6 caracteres']").should("exist");
    cy.get(".modal.show button[type='submit']").should("have.text", "Crear cuenta");
  });

  it("muestra el detalle del error con credenciales incorrectas", () => {
    openAuth();
    cy.get(".modal.show input[name='username']").clear().type("user");
    cy.get(".modal.show input[name='password']").clear().type("clave-erronea", { log: false });
    cy.get(".modal.show button[type='submit']").click();
    cy.toast("No se pudo iniciar sesión");
    cy.contains(".ca-toast", "Usuario o contraseña incorrectos").should("be.visible");
  });

  itWrite("registra un usuario nuevo y entra con rol Cliente", () => {
    const username = `e2e_reg_${Date.now().toString(36)}`;
    openAuth("register");
    cy.get(".modal.show input[name='username']").clear().type(username);
    cy.get(".modal.show input[name='email']").clear().type(`${username}@ejemplo.com`);
    cy.get(".modal.show input[name='password']").clear().type("e2e-pass-123", { log: false });
    cy.get(".modal.show button[type='submit']").click();

    cy.toast("Cuenta creada");
    cy.get(".modal.show").should("not.exist");
    cy.get(".ca-user-name").should("contain.text", username);
    cy.get(".ca-role-badge").should("have.text", "Cliente");

    // Localizamos el id para borrar el usuario al terminar.
    cy.apiLogin("admin").then((token) =>
      cy
        .request({
          url: `${api()}/auth/users?page=1&size=100`,
          headers: { Authorization: `Bearer ${token}` },
        })
        .then((response) => {
          const user = response.body.items.find((u) => u.username === username);
          expect(user, `usuario ${username} listado`).to.exist;
          createdUserId = user.id;
        }),
    );
  });

  itWrite("rechaza un registro con nombre de usuario repetido", () => {
    openAuth("register");
    cy.get(".modal.show input[name='username']").clear().type("user");
    cy.get(".modal.show input[name='email']").clear().type(`duplicado_${Date.now()}@ejemplo.com`);
    cy.get(".modal.show input[name='password']").clear().type("e2e-pass-123", { log: false });
    cy.get(".modal.show button[type='submit']").click();

    cy.toast("No se pudo registrar");
    cy.contains(".ca-toast", "El nombre de usuario o el email ya están registrados").should("be.visible");
    cy.get(".modal.show .ca-auth-form").should("exist");
  });

  itWrite("reanuda una compra pendiente después de iniciar sesión", () => {
    cy.openRoute("/#/funciones");
    cy.get(".ca-showtime-list .ca-showtime button.ca-btn-primary:not([disabled])")
      .contains("Comprar")
      .first()
      .click();
    cy.toast("Inicia sesión");
    cy.get(".modal.show .ca-auth-form").should("be.visible");

    cy.get(".modal.show input[name='username']").clear().type("user");
    cy.get(".modal.show input[name='password']").clear().type("user123", { log: false });
    cy.get(".modal.show button[type='submit']").click();

    cy.get(".modal.show .ca-seat-map", { timeout: 40000 }).should("exist");
    cy.get(".modal.show .ca-booking-title").should("not.be.empty");
  });
});
