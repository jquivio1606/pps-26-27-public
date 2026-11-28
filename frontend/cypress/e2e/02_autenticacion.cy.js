/// <reference types="cypress" />

describe("Autenticación y roles", () => {
  it("inicia y cierra sesión un cliente", () => {
    cy.loginUI("user");
    cy.get(".ca-role-badge").should("have.text", "Cliente");
    cy.logoutUI();
    cy.get(".ca-header-actions button").should("contain.text", "Iniciar sesión");
  });

  it("muestra un error con credenciales incorrectas", () => {
    cy.openRoute("/#/");
    cy.get(".ca-header-actions button").click();
    cy.get(".modal.show .ca-auth-form input[name='username']").clear().type("user");
    cy.get(".modal.show .ca-auth-form input[name='password']").clear().type("clave-erronea");
    cy.get(".modal.show .ca-auth-form button[type='submit']").click();
    cy.toast("No se pudo iniciar sesión");
    cy.get(".modal.show").should("exist");
  });

  ["user", "manager", "admin"].forEach((role) => {
    it(`muestra el menú correspondiente al rol ${role}`, () => {
      cy.loginUI(role);
      cy.get('.ca-header a[href="#/mis-entradas"]').should("be.visible");

      if (role === "user") {
        cy.get('.ca-header a[href="#/dashboard"]').should("not.exist");
        cy.get('.ca-header a[href="#/admin"]').should("not.exist");
        return;
      }

      cy.get('.ca-header a[href="#/dashboard"]').should("be.visible");
      cy.get('.ca-header a[href="#/admin"]').should("be.visible");
      cy.openRoute("/#/admin");
      cy.get('.ca-tabs[role="tablist"]').should("contain.text", "Entradas");
      if (role === "admin") {
        cy.get('.ca-tabs[role="tablist"]').should("contain.text", "Usuarios");
        cy.get('.ca-tabs[role="tablist"]').should("contain.text", "Sistema");
      } else {
        cy.get('.ca-tabs[role="tablist"] a[href="#/admin/usuarios"]').should("not.exist");
        cy.get('.ca-tabs[role="tablist"] a[href="#/admin/sistema"]').should("not.exist");
      }
    });
  });

  it("redirige al inicio si un cliente abre el dashboard", () => {
    cy.loginUI("user");
    cy.openRoute("/#/dashboard");
    cy.toast("Acceso restringido");
    cy.location("hash").should("eq", "#/");
  });
});
