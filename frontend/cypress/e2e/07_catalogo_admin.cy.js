/// <reference types="cypress" />

const itWrite = Cypress.expose("allowWrites") ? it : it.skip;
const api = () => Cypress.expose("apiUrl").replace(/\/$/, "");

const pager = (label) => cy.get(`nav[aria-label="${label}"]`);
const movieCard = () =>
  cy.contains(".ca-card-title", /^Películas \(\d+\)$/).parents(".ca-card");
const movieForm = () =>
  cy.contains(".ca-card-title", /^(Nueva película|Editar película #\d+)$/).parents(".ca-card");
const showtimeForm = () =>
  cy.contains(".ca-card-title", /^(Nueva función|Editar función #\d+)$/).parents(".ca-card");

/** Mueve el paginador de cliente a la página que contiene un índice dado. */
function gotoPage(label, index, size) {
  const page = Math.floor(index / size) + 1;
  pager(label).find(".ca-pager-size").select(String(size));
  for (let p = 1; p < page; p++) {
    pager(label).find('button[aria-label="Página siguiente"]').click();
  }
  pager(label).find(".ca-pager-page").should("contain.text", `${page}/`);
}

function gotoMovie(title) {
  cy.request(`${api()}/movies?page=1&size=100`).then(({ body }) => {
    const index = body.items.findIndex((m) => m.title === title);
    expect(index, `película "${title}" en el listado`).to.be.greaterThan(-1);
    gotoPage("Paginación de películas", index, 10);
  });
}

function gotoShowtime(room) {
  cy.request(`${api()}/showtimes?page=1&size=100`).then(({ body }) => {
    const index = body.items.findIndex((s) => s.room === room);
    expect(index, `función en "${room}" en el listado`).to.be.greaterThan(-1);
    gotoPage("Paginación de funciones", index, 10);
  });
}

describe("Catálogo y funciones desde el panel", () => {
  let movieId = null;
  let showtimeId = null;
  let ticketId = null;

  beforeEach(() => {
    movieId = null;
    showtimeId = null;
    ticketId = null;
  });

  it("lista el catálogo y pagina las tablas con 5 o 10 filas", () => {
    cy.loginUI("manager");
    cy.openRoute("/#/admin");

    cy.contains(".ca-card-title", /^Películas \(\d+\)$/).should("be.visible");
    cy.contains(".ca-card-title", /^Funciones \(\d+\)$/).should("be.visible");

    pager("Paginación de películas").find(".ca-pager-size").should("have.value", "5");
    cy.request(`${api()}/movies?page=1&size=100`).then(({ body }) => {
      const total = body.total;
      movieCard().find("tbody tr").should("have.length", Math.min(5, total));
      pager("Paginación de películas").find(".ca-pager-size").select("10");
      movieCard().find("tbody tr").should("have.length", Math.min(10, total));
    });

    pager("Paginación de películas")
      .find("button[aria-label='Página siguiente']")
      .then(($next) => {
        if ($next.is(":disabled")) {
          cy.wrap($next).should("be.disabled");
        } else {
          cy.wrap($next).click();
          pager("Paginación de películas").find(".ca-pager-page").should("contain.text", "2/");
        }
      });
  });

  itWrite("crea, edita y elimina una película", () => {
    const title = `E2E-Peli-${Date.now().toString(36)}`;

    cy.loginUI("manager");
    cy.openRoute("/#/admin");

    movieForm().within(() => {
      cy.get('input[placeholder="Ej. Origen"]').clear().type(title);
      cy.get('input[placeholder="Ej. Ciencia ficción"]').clear().type("Prueba E2E");
      cy.get('input[type="number"]').clear().type("90");
      cy.contains("button", "Crear película").click();
    });
    cy.toast("Película creada");

    cy.findMovieByTitle(title).then((id) => {
      movieId = id;
      expect(id, "id de película creada").to.be.a("number");
      gotoMovie(title);
      cy.contains("tr", title).should("contain.text", "Prueba E2E");
    });

    cy.contains("tr", title).contains("button", "Editar").click();
    movieForm().within(() => {
      cy.get('input[placeholder="Ej. Origen"]').should("have.value", title);
      cy.get('input[placeholder="Ej. Ciencia ficción"]').clear().type("Prueba editada");
      cy.contains("button", "Guardar cambios").click();
    });
    cy.toast("Película actualizada");
    cy.contains("tr", title).should("contain.text", "Prueba editada");

    cy.on("window:confirm", () => true);
    cy.contains("tr", title).contains("button", "Eliminar").click();
    cy.toast("Película eliminada");
    cy.contains("tr", title).should("not.exist");
    movieId = null;
  });

  itWrite("crea y elimina una función desde el formulario", () => {
    const title = `E2E-Movie-${Date.now().toString(36)}`;
    const room = `E2E-Sala-${Date.now().toString(36)}`;

    cy.createMovieApi(title).then((id) => {
      movieId = id;
    });
    cy.loginUI("manager");
    cy.openRoute("/#/admin");

    showtimeForm().within(() => {
      cy.get("select").select(title);
      cy.get('input[placeholder="Ej. Sala 1"]').clear().type(room);
      cy.get('input[type="datetime-local"]').clear().type("2030-01-01T20:00");
      cy.get('input[type="number"]').eq(0).clear().type("50");
      cy.get('input[type="number"]').eq(1).clear().type("5");
      cy.contains("button", "Crear función").click();
    });
    cy.toast("Función creada");

    cy.findShowtimeByRoom(room).then((id) => {
      showtimeId = id;
      gotoShowtime(room);
      cy.contains("tr", room).should("contain.text", "50");
    });

    cy.on("window:confirm", () => true);
    cy.contains("tr", room).contains("button", "Eliminar").click();
    cy.toast("Función eliminada");
    cy.contains("tr", room).should("not.exist");
    showtimeId = null;
  });

  itWrite("rechaza borrar una película con entradas vendidas", () => {
    const title = `E2E-Bloqueada-${Date.now().toString(36)}`;
    const room = `E2E-Sala-${Date.now().toString(36)}`;

    cy.createMovieApi(title)
      .then((id) => {
        movieId = id;
        return cy.createShowtimeApi(id, room, "2030-02-01T20:00");
      })
      .then((id) => {
        showtimeId = id;
        return cy.apiLogin("user");
      })
      .then((token) =>
        cy
          .request({
            method: "POST",
            url: `${api()}/tickets/book`,
            headers: { Authorization: `Bearer ${token}` },
            body: {
              showtime_id: showtimeId,
              customer_name: `E2E-Bloqueo-${Date.now().toString(36)}`,
              quantity: 1,
              seats: ["A1"],
            },
            log: false,
          })
          .then((response) => {
            expect(response.status).to.eq(201);
            ticketId = response.body.ticket.id;
          }),
      );

    cy.loginUI("manager");
    cy.openRoute("/#/admin");
    gotoMovie(title);

    cy.on("window:confirm", () => true);
    cy.contains("tr", title).contains("button", "Eliminar").click();
    cy.toast("No se pudo eliminar la película");
    cy.contains(".ca-toast", "No se puede eliminar: la película tiene entradas vendidas.").should(
      "be.visible",
    );
    cy.contains("tr", title).should("exist");
  });

  afterEach(() => {
    if (ticketId) {
      cy.deleteTicket(ticketId);
      ticketId = null;
    }
    if (showtimeId) {
      cy.deleteShowtimeApi(showtimeId);
      showtimeId = null;
    }
    if (movieId) {
      cy.deleteMovieApi(movieId);
      movieId = null;
    }
  });
});
