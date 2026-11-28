/// <reference types="cypress" />

const itWrite = Cypress.expose("allowWrites") ? it : it.skip;
const api = () => Cypress.expose("apiUrl").replace(/\/$/, "");

describe("Gestión de entradas por el personal", () => {
  let ticket = null;

  afterEach(() => {
    if (ticket) {
      cy.deleteTicket(ticket.id);
      ticket = null;
    }
  });

  itWrite("busca una entrada, la cancela y libera sus butacas", () => {
    cy.createTicket().then((created) => {
      ticket = created;

      cy.loginUI("manager");
      cy.openRoute("/#/admin/entradas");
      cy.get("input[aria-label='Filtrar entradas por cliente o usuario']").type(ticket.customer_name);
      cy.contains("form[role='search'] button", "Buscar").click();
      cy.contains("tr", ticket.customer_name).should("be.visible");

      cy.on("window:confirm", (message) => {
        expect(message).to.contain("¿Cancelar la entrada");
        return true;
      });
      cy.contains("tr", ticket.customer_name)
        .find("button[title='Cancelar esta entrada y liberar sus butacas']")
        .click();
      cy.toast("Entrada cancelada");

      cy.apiLogin("manager").then((token) => {
        cy.request({
          url: `${api()}/tickets/${ticket.id}`,
          headers: { Authorization: `Bearer ${token}` },
          failOnStatusCode: false,
        })
          .its("status")
          .should("eq", 404);
      });
      cy.request(`${api()}/showtimes/${ticket.showtime_id}/seats`).then((response) => {
        expect(response.body.reserved).not.to.include(ticket.seat);
      });
    });
  });
});
