/// <reference types="cypress" />

describe("Paneles y control de acceso", () => {
  it("muestra los KPI y las tablas del dashboard al personal", () => {
    cy.loginUI("manager");
    cy.openRoute("/#/dashboard");

    cy.get(".ca-kpi-label").then(($labels) => {
      const labels = [...$labels].map((el) => el.textContent.trim());
      expect(labels).to.include.members([
        "Ingresos",
        "Entradas vendidas",
        "Reservas",
        "Usuarios",
        "Películas",
        "Funciones",
      ]);
    });
    cy.get(".ca-kpi-value").should("have.length", 6);
    cy.contains(".ca-card-title", "Ocupación de las salas").should("be.visible");
    cy.contains(".ca-card-title", "Usuarios por rol").should("be.visible");
    cy.contains(".ca-card-title", "Películas más taquilleras").should("be.visible");
    cy.contains(".ca-card-title", "Últimas reservas").should("be.visible");
    cy.get(".ca-bar-fill").should("have.attr", "style");
    cy.get("ul.ca-role-list li").should("have.length.greaterThan", 0);
    cy.get(".ca-table thead th").should("contain.text", "Película");
    cy.get(".ca-table thead th").should("contain.text", "Ingresos");
  });

  it("muestra la información técnica del sistema sin secretos", () => {
    cy.loginUI("admin");
    cy.openRoute("/#/admin/sistema");

    cy.get(".ca-kpi-label").should("contain.text", "Versión");
    cy.get(".ca-kpi-label").should("contain.text", "Usuarios");
    cy.get(".ca-kpi-label").should("contain.text", "Caducidad del token");
    cy.get(".ca-kpi-label").should("contain.text", "SECRET_KEY");
    cy.get("h4.ca-tech-group-title").should("contain.text", "Servidor");
    cy.get("h4.ca-tech-group-title").should("contain.text", "Datos");
    cy.get("h4.ca-tech-group-title").should("contain.text", "Seguridad");
    cy.get("h4.ca-tech-group-title").should("contain.text", "Frontend");
    cy.get("ul.ca-check-list li.ok").should("have.length.greaterThan", 0);
    cy.get("p.ca-mono").should("not.be.empty");

    cy.contains(".ca-form-actions a", "Swagger").should("have.attr", "href").and("match", /\/docs$/);
    cy.contains(".ca-form-actions a", "ReDoc").should("have.attr", "href").and("match", /\/redoc$/);
    cy.contains(".ca-form-actions a", "OpenAPI").should("have.attr", "href").and("match", /\/openapi\.json$/);
  });

  it("bloquea Mis entradas si no hay sesión", () => {
    cy.openRoute("/#/mis-entradas");
    cy.toast("Acceso restringido");
    cy.contains(".ca-toast", "Para ver tus entradas, inicia sesión.").should("be.visible");
    cy.location("hash").should("eq", "#/");
  });

  it("bloquea la gestión de entradas si no hay sesión", () => {
    cy.openRoute("/#/admin/entradas");
    cy.contains(".ca-toast", "Acceso restringido: solo personal de la casa.").should("be.visible");
    cy.location("hash").should("eq", "#/");
  });

  it("bloquea usuarios y sistema al jefe de sala", () => {
    cy.loginUI("manager");
    cy.openRoute("/#/admin/usuarios");
    cy.contains(".ca-toast", "Solo el administrador puede gestionar usuarios.").should("be.visible");
    cy.location("hash").should("eq", "#/");

    cy.openRoute("/#/admin/sistema");
    cy.contains(".ca-toast", "Solo el administrador puede ver el sistema.").should("be.visible");
    cy.location("hash").should("eq", "#/");
  });

  it("redirige una ruta desconocida a la cartelera", () => {
    cy.openRoute("/#/ruta-que-no-existe");
    cy.location("hash").should("eq", "#/");
    cy.get(".ca-hero").should("be.visible");
  });

  it("navega por las pestañas de administración", () => {
    cy.loginUI("admin");
    cy.openRoute("/#/admin");

    cy.get('.ca-tabs a[href="#/admin/entradas"]').click();
    cy.get(".ca-section-head h2").should("have.text", "Entradas");
    cy.get('.ca-tabs a[href="#/admin/usuarios"]').click();
    cy.get(".ca-section-head h2").should("have.text", "Usuarios");
    cy.get('.ca-tabs a[href="#/admin/sistema"]').click();
    cy.get(".ca-section-head h2").should("have.text", "Sistema");
    cy.get('.ca-tabs a[href="#/admin"]').click();
    cy.get(".ca-section-head h2").should("have.text", "Catálogo");
  });
});
