/// <reference types="cypress" />

const itWrite = Cypress.expose("allowWrites") ? it : it.skip;
const api = () => Cypress.expose("apiUrl").replace(/\/$/, "");
const nav = 'nav[aria-label="Paginación de usuarios"]';

/** Lleva la tabla a la página donde aparece un usuario recién creado. */
function gotoUser(username) {
  cy.apiLogin("admin").then((token) =>
    cy
      .request({
        url: `${api()}/auth/users?page=1&size=100`,
        headers: { Authorization: `Bearer ${token}` },
      })
      .then(({ body }) => {
        const index = body.items.findIndex((u) => u.username === username);
        expect(index, `usuario "${username}" en el listado`).to.be.greaterThan(-1);
        const page = Math.floor(index / 10) + 1;
        if (page > 1) {
          for (let p = 1; p < page; p++) {
            cy.get(nav).contains("button", "Siguiente »").click();
          }
          cy.get(nav).find("button.active").should("have.text", String(page));
        }
      }),
  );
}

describe("Gestión de usuarios", () => {
  let userId = null;

  beforeEach(() => {
    userId = null;
  });

  it("lista usuarios con roles y protege la cuenta propia", () => {
    cy.loginUI("admin");
    cy.openRoute("/#/admin/usuarios");

    cy.get(".ca-table thead th").should("contain.text", "Usuario");
    cy.get(".ca-table thead th").should("contain.text", "Email");
    cy.get(".ca-table thead th").should("contain.text", "Rol");
    cy.get(".ca-table tbody tr").should("have.length.greaterThan", 0);

    cy.contains("tr", "admin").should("contain.text", "(tú)");
    cy.contains("tr", "admin").find("select.ca-role-select").should("have.value", "admin");
    cy.contains("tr", "admin")
      .find('button[title="No puedes eliminar tu propia cuenta"]')
      .should("be.disabled");
  });

  itWrite("cambia el rol de un usuario desechable y lo revierte", () => {
    const username = `e2e_rol_${Date.now().toString(36)}`;
    cy.createUserApi(username).then((id) => {
      userId = id;
    });

    cy.loginUI("admin");
    cy.openRoute("/#/admin/usuarios");
    gotoUser(username);

    const row = () => cy.contains("tr", username);
    row().find("select.ca-role-select").should("have.value", "user").select("manager");
    cy.toast("Rol actualizado");
    cy.contains(".ca-toast", `${username} → Jefe`).should("be.visible");
    row().find("select.ca-role-select").should("have.value", "manager");

    row().find("select.ca-role-select").select("user");
    cy.toast("Rol actualizado");
    row().find("select.ca-role-select").should("have.value", "user");
  });

  itWrite("restablece la contraseña de un usuario desechable", () => {
    const username = `e2e_pass_${Date.now().toString(36)}`;
    const newPassword = "nueva-pass-456";
    cy.createUserApi(username).then((id) => {
      userId = id;
    });

    cy.loginUI("admin");
    cy.openRoute("/#/admin/usuarios");
    gotoUser(username);

    cy.contains("tr", username).contains("button", "Contraseña").click();
    cy.get(".modal.show").should("contain.text", "Nueva contraseña");
    cy.get(".modal.show input[type='password']").eq(0).clear().type(newPassword, { log: false });
    cy.get(".modal.show input[type='password']").eq(1).clear().type(newPassword, { log: false });
    cy.contains(".modal.show button", "Restablecer contraseña").click();

    cy.toast("Contraseña restablecida");
    cy.get(".modal.show").should("not.exist");
    cy.request({
      method: "POST",
      url: `${api()}/auth/login`,
      form: true,
      body: { username, password: newPassword },
      log: false,
    }).its("status").should("eq", 200);
  });

  it("valida que las dos contraseñas coincidan antes de guardar", () => {
    cy.loginUI("admin");
    cy.openRoute("/#/admin/usuarios");

    cy.contains("tr", "user").contains("button", "Contraseña").click();
    cy.get(".modal.show").should("contain.text", "Nueva contraseña");
    cy.get(".modal.show input[type='password']").eq(0).clear().type("abc123", { log: false });
    cy.get(".modal.show input[type='password']").eq(1).clear().type("abc124", { log: false });

    cy.get(".modal.show input.is-invalid").should("exist");
    cy.contains(".modal.show .invalid-feedback", "Las contraseñas no coinciden.").should("be.visible");
    cy.contains(".modal.show button", "Restablecer contraseña").should("be.disabled");
    cy.contains(".modal.show button", "Cancelar").click();
    cy.get(".modal.show").should("not.exist");
  });

  itWrite("elimina un usuario desechable tras confirmarlo", () => {
    const username = `e2e_del_${Date.now().toString(36)}`;
    cy.createUserApi(username).then((id) => {
      userId = id;
    });

    cy.loginUI("admin");
    cy.openRoute("/#/admin/usuarios");
    gotoUser(username);

    cy.on("window:confirm", (message) => {
      expect(message).to.contain(`¿Eliminar la cuenta de "${username}"?`);
      return true;
    });
    cy.contains("tr", username).contains("button", "Eliminar").click();
    cy.toast("Usuario eliminado");
    cy.contains(".ca-toast", username).should("be.visible");
    cy.contains("tr", username).should("not.exist");
    userId = null;
  });

  afterEach(() => {
    if (userId) {
      cy.deleteUserApi(userId);
      userId = null;
    }
  });
});
