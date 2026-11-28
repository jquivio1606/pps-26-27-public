// apiUrl es público: se lee de forma síncrona con Cypress.expose().
// Las credenciales son secretos: se leen dentro de la cadena con cy.env().
const apiUrl = () => Cypress.expose("apiUrl").replace(/\/$/, "");

/** Navega a una ruta hash de la SPA y espera a que termine de cargar. */
Cypress.Commands.add("openRoute", (route = "/#/") => {
  cy.visit(route);
  cy.get(".ca-header").should("be.visible");
  cy.get("main.ca-main .ca-loading").should("not.exist");
});

/** Login por la interfaz (no por API), como haría un usuario real. */
Cypress.Commands.add("loginUI", (role = "user") => {
  return cy.env(["credentials"]).then(({ credentials }) => {
    const { username, password } = credentials[role];
    cy.openRoute("/#/");
    cy.get(".ca-header-actions button").click();
    cy.get(".modal.show .ca-auth-form").should("be.visible");
    cy.get(".modal.show input[name='username']").clear().type(username);
    cy.get(".modal.show input[name='password']").clear().type(password, { log: false });
    cy.get(".modal.show .ca-auth-form button[type='submit']").click();
    cy.get(".modal.show").should("not.exist");
    cy.get(".ca-user-name").should("contain.text", username);
    return cy
      .window()
      .its("localStorage")
      .invoke("getItem", "cine_token")
      .should("match", /^.+$/);
  });
});

Cypress.Commands.add("logoutUI", () => {
  cy.get(".ca-header button").contains("Salir").click();
  cy.get(".ca-header-actions button").should("be.visible");
});

Cypress.Commands.add("toast", (text) => {
  cy.contains(".ca-toast", text).should("be.visible");
});

Cypress.Commands.add("apiLogin", (role = "user") => {
  return cy.env(["credentials"]).then(({ credentials }) => {
    const { username, password } = credentials[role];
    return cy
      .request({
        method: "POST",
        url: `${apiUrl()}/auth/login`,
        form: true,
        body: { username, password },
        log: false,
      })
      .then((response) => {
        expect(response.status).to.eq(200);
        return response.body.access_token;
      });
  });
});

/** Crea una entrada real contra la API; hay que borrarla después. */
Cypress.Commands.add("createTicket", (role = "user", seatLabel = null) => {
  return cy.apiLogin(role).then((token) => {
    return cy.request(`${apiUrl()}/showtimes?page=1&size=100`).then((response) => {
      const showtime = response.body.items.find((s) => s.available_seats > 0);
      expect(showtime, "debe haber funciones libres").to.exist;

      return cy.request(`${apiUrl()}/showtimes/${showtime.id}/seats`).then((seatResponse) => {
        let seat = seatLabel;
        if (!seat) {
          for (const row of seatResponse.body.rows) {
            const free = row.seats.find((s) => !s.reserved);
            if (free) {
              seat = free.label;
              break;
            }
          }
        }
        expect(seat, "debe haber butacas libres").to.exist;

        const customer_name = `E2E-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e5)}`;
        return cy
          .request({
            method: "POST",
            url: `${apiUrl()}/tickets/book`,
            headers: { Authorization: `Bearer ${token}` },
            body: {
              showtime_id: showtime.id,
              customer_name,
              quantity: 1,
              seats: [seat],
            },
          })
          .then((booking) => {
            expect(booking.status).to.eq(201);
            return {
              id: booking.body.ticket.id,
              customer_name,
              seat,
              showtime_id: showtime.id,
            };
          });
      });
    });
  });
});

/** Limpia una entrada; 404 es OK si la prueba ya la canceló desde la UI. */
Cypress.Commands.add("deleteTicket", (id) => {
  return cy.apiLogin("manager").then((token) => {
    return cy
      .request({
        method: "DELETE",
        url: `${apiUrl()}/tickets/${id}`,
        headers: { Authorization: `Bearer ${token}` },
        failOnStatusCode: false,
      })
      .then((response) => {
        expect([204, 404], `limpieza de ${id} (HTTP ${response.status})`).to.include(response.status);
      });
  });
});

/** Abre el modal de compra de la primera función con entradas disponibles. */
Cypress.Commands.add("openFirstBooking", () => {
  cy.openRoute("/#/funciones");
  cy.get(".ca-showtime-list .ca-showtime button.ca-btn-primary:not([disabled])")
    .contains("Comprar")
    .first()
    .click();
  cy.get(".modal.show .ca-seat-map", { timeout: 40000 }).should("exist");
});

// ---------- Apoyo para pruebas que crean datos desechables ------------------ //

const authHeaders = (token) => ({ Authorization: `Bearer ${token}` });

Cypress.Commands.add("createMovieApi", (title) => {
  return cy.apiLogin("manager").then((token) =>
    cy
      .request({
        method: "POST",
        url: `${apiUrl()}/movies`,
        headers: authHeaders(token),
        body: { title, genre: "Prueba E2E", duration_minutes: 90 },
      })
      .then((response) => {
        expect(response.status).to.eq(201);
        return response.body.id;
      }),
  );
});

Cypress.Commands.add("deleteMovieApi", (id) => {
  return cy.apiLogin("manager").then((token) =>
    cy
      .request({
        method: "DELETE",
        url: `${apiUrl()}/movies/${id}`,
        headers: authHeaders(token),
        failOnStatusCode: false,
      })
      .then((response) => {
        expect([204, 404], `borrar película ${id} (HTTP ${response.status})`).to.include(response.status);
      }),
  );
});

Cypress.Commands.add("createShowtimeApi", (movieId, room, start_time) => {
  return cy.apiLogin("manager").then((token) =>
    cy
      .request({
        method: "POST",
        url: `${apiUrl()}/showtimes`,
        headers: authHeaders(token),
        body: { movie_id: movieId, room, start_time, total_seats: 50, price: 5 },
      })
      .then((response) => {
        expect(response.status).to.eq(201);
        return response.body.id;
      }),
  );
});

Cypress.Commands.add("deleteShowtimeApi", (id) => {
  return cy.apiLogin("manager").then((token) =>
    cy
      .request({
        method: "DELETE",
        url: `${apiUrl()}/showtimes/${id}`,
        headers: authHeaders(token),
        failOnStatusCode: false,
      })
      .then((response) => {
        expect([204, 404], `borrar función ${id} (HTTP ${response.status})`).to.include(response.status);
      }),
  );
});

Cypress.Commands.add("findMovieByTitle", (title) =>
  cy.request(`${apiUrl()}/movies?page=1&size=100`).then((response) => {
    const movie = response.body.items.find((m) => m.title === title);
    expect(movie, `película "${title}"`).to.exist;
    return movie.id;
  }),
);

Cypress.Commands.add("findShowtimeByRoom", (room) =>
  cy.request(`${apiUrl()}/showtimes?page=1&size=100`).then((response) => {
    const showtime = response.body.items.find((s) => s.room === room);
    expect(showtime, `función en "${room}"`).to.exist;
    return showtime.id;
  }),
);

Cypress.Commands.add("createUserApi", (username) =>
  cy
    .request({
      method: "POST",
      url: `${apiUrl()}/auth/register`,
      body: {
        username,
        email: `${username}@ejemplo.com`,
        password: "e2e-pass-123",
      },
    })
    .then((response) => {
      expect(response.status).to.eq(201);
      return response.body.id;
    }),
);

Cypress.Commands.add("deleteUserApi", (id) => {
  return cy.apiLogin("admin").then((token) =>
    cy
      .request({
        method: "DELETE",
        url: `${apiUrl()}/auth/users/${id}`,
        headers: authHeaders(token),
        failOnStatusCode: false,
      })
      .then((response) => {
        expect([204, 404], `borrar usuario ${id} (HTTP ${response.status})`).to.include(response.status);
      }),
  );
});
