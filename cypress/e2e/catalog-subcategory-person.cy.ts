// CAD-9 (ADR-0030 do lrf.budgetplus.api): cadastra categoria, subcategoria e pessoa na aba Categorias, lanca um gasto
// com as tres e confere no Resumo a subcategoria embaixo da categoria, o bloco "Por pessoa" e o filtro por pessoa.
describe('Cadastro de categorias, subcategoria e para quem', () => {
  const stamp = Date.now();
  const accountName = `E2E CAD ${stamp}`;
  const category = `Casa E2E ${stamp}`;
  const subcategory = `Reforma ${stamp}`;
  const person = `Filho E2E ${stamp}`;
  const description = `Tinta E2E ${stamp}`;

  beforeEach(() => {
    cy.login(Cypress.env('demoEmail'), Cypress.env('demoPassword'));
    cy.visit('/');
    cy.get('[data-cy=session-active]').should('be.visible');
  });

  it('cadastra, lanca com subcategoria e pessoa e ve no resumo', () => {
    // 1) Cadastro: categoria, subcategoria e pessoa
    cy.get('[data-cy=tab-categories]').click();
    cy.get('[data-cy=catalog-category-name]').type(category);
    cy.get('[data-cy=catalog-category-add]').click();
    cy.get('[data-cy=catalog-done]').should('contain', category);

    cy.get(`[data-cy=catalog-category-row][data-category="${category}"]`).find('[data-cy=catalog-category-open]').click();
    cy.get('[data-cy=catalog-subcategory-name]').type(subcategory);
    cy.get('[data-cy=catalog-subcategory-add]').click();
    cy.get(`[data-cy=catalog-category-row][data-category="${category}"]`)
      .find('[data-cy=catalog-subcategory-chip]')
      .should('contain', subcategory);

    cy.get('[data-cy=catalog-person-name]').type(person);
    cy.get('[data-cy=catalog-person-add]').click();
    cy.get('[data-cy=catalog-people]').contains('td', person).should('be.visible');

    // 2) Conta para o lancamento
    cy.get('[data-cy=tab-accounts]').click();
    cy.get('[data-cy=account-name]').type(accountName);
    cy.get('[data-cy=account-scope]').select('Personal');
    cy.get('[data-cy=account-submit]').click();
    cy.get('[data-cy=accounts-table]').contains('td', accountName).should('be.visible');

    // 3) Lancamento com subcategoria e para quem
    cy.backToApp();
    cy.get('[data-cy=tab-transactions]').click();
    cy.get('[data-cy=tx-account]').select(accountName);
    cy.get('[data-cy=tx-payment-method]').select('Pix');
    cy.get('[data-cy=tx-description]').type(description);
    cy.get('[data-cy=tx-category]').type(category);
    cy.get('[data-cy=tx-subcategory-suggestions] option').should('have.attr', 'value', subcategory);
    cy.get('[data-cy=tx-subcategory]').type(subcategory);
    cy.get('[data-cy=tx-person]').select(person);
    cy.get('[data-cy=tx-amount]').type('230.00');
    cy.get('[data-cy=tx-submit]').click();

    cy.get('[data-cy=tx-table]').contains('tr', description).within(() => {
      cy.get('[data-cy=tx-subcategory-label]').should('contain', subcategory);
      cy.get('[data-cy=tx-person-label]').should('contain', person);
    });

    // 4) Resumo: subcategoria embaixo da categoria, bloco por pessoa e filtro por pessoa
    cy.get('[data-cy=tab-summary]').click();
    cy.waitForSummary('[data-cy=by-category]', subcategory);
    cy.get(`[data-cy=by-category] [data-cy=by-subcategory][data-subcategory="${subcategory}"]`).should('contain', '230,00');
    cy.get('[data-cy=by-person]').contains('li', person).should('contain', '230,00');

    cy.get('[data-cy=summary-person]').select(person);
    cy.get('[data-cy=summary-apply]').click();
    cy.get('[data-cy=stat-expense]').should('contain', '230,00');
    cy.get('[data-cy=by-category]').contains('li', category).should('contain', '230,00');
  });
});
