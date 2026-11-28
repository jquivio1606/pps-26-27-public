import "./commands";

// Despierta ambos servicios de Render antes de la primera prueba.
before(() => {
  cy.task("warmUp", null, { timeout: 180000 });
});

// Los modales de React-Bootstrap se cierran con Escape; aseguramos estado limpio.
beforeEach(() => {
  cy.clearLocalStorage();
  cy.clearCookies();
});
