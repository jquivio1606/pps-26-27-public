/// <reference types="cypress" />

describe("Cartelera y navegación", () => {
  it("carga la home con el hero y las películas", () => {
    cy.openRoute("/#/");
    cy.get(".ca-hero").should("contain.text", "Vive el cine");
    cy.get(".ca-movie-card").should("have.length.greaterThan", 0);
  });

  it("va a Funciones y filtra por película", () => {
    cy.openRoute("/#/");
    cy.get('.ca-header a[href="#/funciones"]').click();
    cy.get(".ca-showtime-list .ca-showtime").should("have.length.greaterThan", 0);

    cy.get("select#filter-movie option").then(($options) => {
      // La opción "Todas" no tiene valor; las demás son ids de película.
      const titles = [...$options].filter((option) => option.value).map((option) => option.textContent.trim());
      if (!titles.length) return;

      cy.get("select#filter-movie").select(titles[0]);
      // should() con callback reconsulta el DOM mientras React aplica el filtro.
      cy.get(".ca-showtime-list .ca-showtime h4").should(($headings) => {
        const visibles = [...$headings].map((heading) => heading.textContent.trim());
        expect(visibles.length, "hay funciones filtradas").to.be.greaterThan(0);
        expect(visibles.every((title) => title === titles[0]), `Solo funciones de ${titles[0]}`).to.be.true;
      });
    });
  });

  it("pasa de página en la cartelera", () => {
    cy.openRoute("/#/");
    cy.get("nav[aria-label='Paginación de cartelera']").then(($nav) => {
      if (!$nav.text().includes("Siguiente")) {
        cy.log("Solo hay una página de cartelera");
        return;
      }
      cy.get(".ca-movie-card")
        .invoke("text")
        .then((antes) => {
          // Consulta fresca: el componente se vuelve a renderizar al paginar.
          cy.get("nav[aria-label='Paginación de cartelera']").contains("button", "Siguiente").click();
          cy.get(".ca-movie-card").invoke("text").should("not.eq", antes);
          cy.get("nav[aria-label='Paginación de cartelera'] button.active").should("have.text", "2");
        });
    });
  });
});
