// DT-2: os campos de valor tem a mascara do real (1.234,56) enquanto a pessoa digita, aceitam colar o valor com ou sem
// pontuacao e mandam o numero para a API. O formulario de orcamento serve de exemplo: todos usam o mesmo MoneyField.
describe('Campo de dinheiro', () => {
  beforeEach(() => {
    cy.login(Cypress.env('demoEmail'), Cypress.env('demoPassword'));
    cy.visit('/');
    cy.get('[data-cy=session-active]').should('be.visible');
    cy.get('[data-cy=tab-budgets]').click();
  });

  const amount = () => cy.get('[data-cy=budget-amount]');
  const paste = (text: string) =>
    amount().clear().trigger('paste', { clipboardData: { getData: () => text } });

  it('mostra os milhares e os centavos enquanto digita', () => {
    amount().type('1234567,8').should('have.value', '1.234.567,8');
    // O ponto digitado vira a virgula dos centavos: os milhares a mascara poe sozinha.
    amount().clear().type('1234.56').should('have.value', '1.234,56');
    amount().clear().type('12,345').should('have.value', '12,34');
    amount().clear().type('1a2b3').should('have.value', '123');
    // Valor positivo: o sinal de menos nao entra.
    amount().clear().type('-50').should('have.value', '50');
  });

  it('aceita colar o valor com ou sem pontuacao', () => {
    paste('1.234,56');
    amount().should('have.value', '1.234,56');
    paste('1234.56');
    amount().should('have.value', '1.234,56');
    paste('R$ 2.500');
    amount().should('have.value', '2.500');
    paste('1,234.5');
    amount().should('have.value', '1.234,5');
  });

  it('recusa zero e grava o numero, que volta formatado para editar', () => {
    const category = `Mascara DT2 ${Date.now()}`;
    cy.get('[data-cy=budget-category]').type(category);
    cy.get('[data-cy=budget-scope]').select('Personal');

    amount().type('0');
    amount().should(($input) => {
      const input = $input[0] as HTMLInputElement;
      expect(input.validity.customError).to.equal(true);
      expect(input.validationMessage).to.equal('Informe um valor maior que zero.');
    });
    cy.get('[data-cy=budget-submit]').click();
    cy.get(`[data-cy=budget-row][data-category="${category}"]`).should('not.exist');

    amount().clear().type('2500,5');
    cy.get('[data-cy=budget-submit]').click();
    const row = () => cy.get(`[data-cy=budgets-personal] [data-cy=budget-row][data-category="${category}"]`);
    row().find('[data-cy=budget-row-amount]').should('contain', '2.500,50');
    row().find('[data-cy=budget-change]').click();
    cy.get('[data-cy=budget-change-amount]').should('have.value', '2.500,50');
  });

  // Em /conta/ (lrf.budgetplus.account.web), o mesmo campo: o saldo da conta aceita negativo, o limite do cartao nao.
  it('em Minha conta, o saldo negativo e o limite do cartao voltam formatados', () => {
    const stamp = Date.now();
    const [account, card] = [`E2E Mascara ${stamp}`, `E2E Mascara Cartao ${stamp}`];
    const row = () => cy.contains('[data-cy=account-row]', account);
    cy.visit('/conta/contas');
    cy.get('[data-cy=account-name]').type(account);
    cy.get('[data-cy=account-submit]').click();

    row().find('[data-cy=account-balance-edit]').click();
    cy.get('[data-cy=account-balance-amount]').type('-1234.5').should('have.value', '-1.234,5');
    cy.get('[data-cy=account-balance-save]').click();
    row().find('[data-cy=account-balance-value]').should('contain', '-').and('contain', '1.234,50');
    row().find('[data-cy=account-balance-edit]').click();
    cy.get('[data-cy=account-balance-amount]').should('have.value', '-1.234,50');

    cy.get('[data-cy=tab-cards]').click();
    cy.get('[data-cy=card-account]').select(account);
    cy.get('[data-cy=card-label]').type(card);
    cy.get('[data-cy=card-lastfour]').type('4242');
    cy.get('[data-cy=card-limit]').type('-12345,67').should('have.value', '12.345,67');
    cy.get('[data-cy=card-submit]').click();
    cy.contains('[data-cy=card-row]', card).should('contain', '12.345,67').find('[data-cy=card-edit-open]').click();
    cy.get('[data-cy=card-edit-limit]').should('have.value', '12.345,67');
  });
});
