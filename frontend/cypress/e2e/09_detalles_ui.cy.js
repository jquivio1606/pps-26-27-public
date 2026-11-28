/// <reference types="cypress" />

describe("Detalles de la interfaz", () => {
  it("abre la ficha de una película con el teclado", () => {
    cy.openRoute("/#/");
    cy.get(".ca-movie-card").first().focus().trigger("keydown", { key: "Enter" });

    cy.get(".modal.show .modal-dialog.modal-xl").should("be.visible");
    cy.get(".modal.show .ca-movie-detail h2").should("not.be.empty");
    cy.get(".modal.show .ca-movie-tags").should("contain.text", "funciones");
    cy.get(".modal.show .ca-showtime-list").should("exist");
  });

  it("muestra leyenda, pantalla y resumen al elegir butacas", () => {
    cy.loginUI("user");
    cy.openFirstBooking();

    cy.get(".modal.show .ca-legend").should("have.length", 3);
    cy.get(".modal.show .ca-seat-legend").should("contain.text", "Libre");
    cy.get(".modal.show .ca-seat-legend").should("contain.text", "Tu selección");
    cy.get(".modal.show .ca-seat-legend").should("contain.text", "Ocupada");
    cy.get(".modal.show .ca-screen").should("have.text", "PANTALLA");

    cy.get(".modal.show button[type='submit']")
      .should("be.disabled")
      .and("contain.text", "Selecciona 1 butaca(s) · 0/1");

    cy.get(".modal.show .ca-seat:not(.reserved)").first().click();
    cy.get(".modal.show .ca-seat.selected").should("have.length", 1).and("have.attr", "aria-pressed", "true");
    cy.get(".modal.show .ca-booking-summary").should("contain.text", "Butacas seleccionadas");
    cy.get(".modal.show .ca-booking-summary .row.total").should("contain.text", "Total");
    cy.get(".modal.show button[type='submit']")
      .should("not.be.disabled")
      .and("contain.text", "Confirmar 1 entrada(s)");

    cy.get(".modal.show button[aria-label='Más']").click();
    cy.get(".modal.show .ca-qty input").should("have.value", "2");
    cy.get(".modal.show button[type='submit']")
      .should("be.disabled")
      .and("contain.text", "Selecciona 2 butaca(s) · 1/2");
    cy.get(".modal.show button[aria-label='Menos']").click();
    cy.get(".modal.show .ca-qty input").should("have.value", "1");
    cy.get(".modal.show button[type='submit']").should("not.be.disabled");

    cy.get("body").type("{esc}");
    cy.get(".modal.show").should("not.exist");
  });

  it("avisa si se eligen más butacas que entradas", () => {
    cy.loginUI("user");
    cy.openFirstBooking();

    cy.get(".modal.show .ca-seat:not(.reserved)").eq(0).click();
    cy.get(".modal.show .ca-seat:not(.reserved)").eq(1).click();

    cy.toast("Máximo alcanzado");
    cy.contains(".ca-toast", "Solo puedes elegir 1 butaca(s) para 1 entrada(s).").should("be.visible");
    cy.get(".modal.show .ca-seat.selected").should("have.length", 1);

    cy.get("body").type("{esc}");
    cy.get(".modal.show").should("not.exist");
  });

  it("pagina el listado de funciones", () => {
    cy.openRoute("/#/funciones");
    cy.get(".ca-showtime-list .ca-showtime").should("have.length", 6);

    const p = 'nav[aria-label="Paginación de funciones"]';
    cy.get(p).should("exist");
    cy.get(p).find("button.active").should("have.text", "1");
    cy.get(p).contains("button", "Siguiente »").click();
    cy.get(p).find("button.active").should("have.text", "2");
    cy.get(".ca-showtime-list .ca-showtime").should("have.length.greaterThan", 0);
  });

  it("muestra el estado vacío al buscar una entrada inexistente", () => {
    const query = `E2E-NO-EXISTE-${Date.now().toString(36)}`;
    cy.loginUI("manager");
    cy.openRoute("/#/admin/entradas");

    cy.get('input[aria-label="Filtrar entradas por cliente o usuario"]').clear().type(query);
    cy.contains("button", "Buscar").click();
    cy.get(".ca-empty").should("contain.text", `No hay entradas que coincidan con «${query}».`);

    cy.contains("button", "Limpiar").click();
    cy.get(".ca-empty").should("not.contain.text", query);
  });

  it("descarta un aviso al hacer clic en él", () => {
    cy.openRoute("/#/mis-entradas");
    cy.toast("Acceso restringido");
    cy.contains(".ca-toast", "Acceso restringido").click();
    cy.contains(".ca-toast", "Acceso restringido").should("not.exist");
  });

  it("abre el menú en móvil y respeta los enlaces del pie", () => {
    cy.viewport(600, 800);
    cy.openRoute("/#/");

    cy.get(".ca-hamburger").should("be.visible").click();
    cy.get("#main-nav").should("be.visible").and("contain.text", "Funciones");
    cy.get("#main-nav a").contains("Funciones").click();
    cy.location("hash").should("eq", "#/funciones");

    cy.get('.ca-footer a[href="#/mis-entradas"]').should("contain.text", "Mis entradas").click();
    cy.toast("Acceso restringido");
    cy.location("hash").should("eq", "#/");
  });
});
