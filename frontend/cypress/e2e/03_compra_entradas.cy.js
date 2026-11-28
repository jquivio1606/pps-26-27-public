/// <reference types="cypress" />

const itWrite = Cypress.expose("allowWrites") ? it : it.skip;
const api = () => Cypress.expose("apiUrl").replace(/\/$/, "");

describe("Compra de entradas", () => {
  let ticketId = null;

  afterEach(() => {
    if (ticketId) {
      cy.deleteTicket(ticketId);
      ticketId = null;
    }
  });

  it("muestra las funciones de una película en su modal", () => {
    cy.openRoute("/#/");
    cy.get(".ca-movie-card").first().click();
    cy.get(".modal.show .modal-dialog.modal-xl").should("be.visible");
    cy.get(".modal.show h2").invoke("text").should("not.be.empty");

    cy.get(".modal.show").then(($modal) => {
      if (!$modal.text().includes("No hay funciones programadas")) {
        cy.get(".modal.show .ca-showtime").should("have.length.greaterThan", 0);
      }
    });
  });

  itWrite("compra una entrada desde la web y la verifica en Mis entradas", () => {
    cy.loginUI("user");
    cy.openFirstBooking();
    const customer = `E2E-${Date.now().toString(36)}`;
    let seatLabel;

    cy.get(".modal.show input[maxlength='150']").clear().type(customer);
    cy.get(".modal.show button.ca-seat:not(.reserved):not([disabled])")
      .first()
      .then(($seat) => {
        seatLabel = $seat.attr("aria-label").replace("Butaca ", "");
        cy.wrap($seat).click();
        cy.contains(".modal.show button[type='submit']", "Confirmar").click();
      });

    cy.toast("¡Compra confirmada!");
    cy.get(".modal.show").should("not.exist");

    cy.apiLogin("user").then((token) => {
      cy.request({
        url: `${api()}/tickets?search=${encodeURIComponent(customer)}`,
        headers: { Authorization: `Bearer ${token}` },
      }).then((response) => {
        expect(response.body.items).to.have.length(1);
        const ticket = response.body.items[0];
        ticketId = ticket.id;
        expect(ticket.seats).to.include(seatLabel);
      });
    });

    cy.contains(".ca-header a", "Mis entradas").click();
    cy.contains(".ca-ticket", customer).should("be.visible");
  });

  itWrite("muestra como ocupada una butaca reservada desde la API", () => {
    cy.createTicket().then((ticket) => {
      ticketId = ticket.id;
      cy.loginUI("user");
      cy.openFirstBooking();
      cy.get(`.modal.show button.ca-seat[aria-label="Butaca ${ticket.seat} ocupada"]`)
        .should("have.class", "reserved")
        .and("be.disabled");
    });
  });
});
