// BETA-9 (lrf.budgetplus.api): o cartao de debito sai direto da conta, sem fatura. O catalogo de meios de pagamento
// (lrf.budgetplus.account.api 1.3.1) nao pede cartao para ele, entao a tela nao mostra o seletor de cartao de credito,
// e o transactions aceita o lancamento e a recorrencia. Antes, a tela exigia um cartao de credito e o transactions
// recusava com 400 transaction.card_not_allowed; a importacao de extrato tirava o debito da lista de meios.
describe('Cartao de debito', () => {
  beforeEach(() => {
    cy.login(Cypress.env('demoEmail'), Cypress.env('demoPassword'));
    cy.visit('/');
    cy.get('[data-cy=session-active]').should('be.visible');
  });

  it('lanca gasto e recorrencia no debito sem pedir cartao e oferece o debito no extrato', () => {
    // Nomes gerados dentro do teste: uma nova tentativa do Cypress nao reaproveita a conta anterior.
    const stamp = Date.now();
    const accountName = `E2E Debito ${stamp}`;
    const description = `Farmacia E2E ${stamp}`;
    const category = `Saude ${stamp}`;
    const recurring = `Streaming E2E ${stamp}`;

    // 1) Conta PF, sem cartao de credito: antes o formulario nem enviava o debito sem um cartao cadastrado.
    cy.get('[data-cy=tab-accounts]').click();
    cy.get('[data-cy=account-name]').type(accountName);
    cy.get('[data-cy=account-scope]').select('Personal');
    cy.get('[data-cy=account-submit]').click();
    cy.get('[data-cy=accounts-table]').contains('td', accountName).should('be.visible');

    // 2) Gasto no debito: o code enviado e "DebitCard" e o seletor de cartao nao aparece.
    cy.backToApp();
    cy.get('[data-cy=tab-transactions]').click();
    cy.get('[data-cy=tx-account]').select(accountName);
    cy.get('[data-cy=tx-payment-method]').select('Cartao de debito');
    cy.get('[data-cy=tx-payment-method]').should('have.value', 'DebitCard');
    cy.get('[data-cy=tx-card]').should('not.exist');
    cy.get('[data-cy=tx-description]').type(description);
    cy.get('[data-cy=tx-category]').type(category);
    cy.get('[data-cy=tx-amount]').type('37.80');
    cy.get('[data-cy=tx-submit]').click();

    cy.get('[data-cy=tx-table]').contains('tr', description).should('contain', 'Cartao de debito').and('contain', '37,80');

    // 3) O Resumo (projecao do reporting) agrupa pelo code do meio.
    cy.get('[data-cy=tab-summary]').click();
    cy.waitForSummary('[data-cy=by-category]', category);
    cy.get('[data-cy=by-category]').contains('li', category).should('contain', '37,80');
    cy.get('[data-cy=by-payment-method]').contains('DebitCard').should('be.visible');

    // 4) Recorrencia no debito: tambem sem cartao. Editar mostra o meio gravado; no fim, a regra sai.
    cy.get('[data-cy=tab-recurrences]').click();
    cy.get('[data-cy=rec-account]').select(accountName);
    cy.get('[data-cy=rec-payment-method]').select('Cartao de debito');
    cy.get('[data-cy=rec-card]').should('not.exist');
    cy.get('[data-cy=rec-description]').type(recurring);
    cy.get('[data-cy=rec-category]').type(`Lazer ${stamp}`);
    cy.get('[data-cy=rec-amount]').type('39.90');
    cy.get('[data-cy=rec-frequency]').select('Monthly');
    cy.get('[data-cy=rec-submit]').click();

    const ruleRow = () => cy.contains('[data-cy=rec-row]', recurring);
    ruleRow().find('[data-cy=rec-value]').should('contain', '39,90');
    ruleRow().find('[data-cy=rec-edit]').click();
    cy.get('[data-cy=rec-payment-method]').should('have.value', 'DebitCard');
    cy.get('[data-cy=rec-card]').should('not.exist');
    cy.get('[data-cy=rec-cancel]').click();
    ruleRow().find('[data-cy=rec-remove]').click();
    cy.contains('[data-cy=rec-row]', recurring).should('not.exist');

    // 5) Importacao de extrato: o debito volta a ser um meio da conta; o credito continua fora (vai pela fatura).
    cy.get('[data-cy=tab-import]').click();
    cy.get('[data-cy=import-payment-method]').select('Cartao de debito');
    cy.get('[data-cy=import-payment-method]').should('have.value', 'DebitCard');
    cy.get('[data-cy=import-payment-method] option').should('not.contain', 'Cartao de credito');
  });
});
