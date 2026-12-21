// DT-1: CPF e CNPJ com a mascara enquanto digita (000.000.000-00 e 00.000.000/0000-00), em Minha conta (/conta/,
// budgetplus.account.web). A mascara segue o escopo da conta, colar aceita o numero com ou sem pontuacao, apagar a
// pontuacao apaga o digito antes dela, e a API recebe so os digitos (a lista mostra formatado).
describe('Campo de CPF e CNPJ', () => {
  beforeEach(() => {
    cy.login(Cypress.env('demoEmail'), Cypress.env('demoPassword'));
    cy.visit('/conta/contas');
    cy.get('[data-cy=account-form]').should('be.visible');
  });

  const taxId = () => cy.get('[data-cy=account-taxid]');

  it('mascara o CPF na conta PF e o CNPJ na conta PJ, e grava so os digitos', () => {
    const account = `E2E Documento ${Date.now()}`;
    cy.get('[data-cy=account-name]').type(account);

    cy.get('[data-cy=account-scope]').select('Personal');
    taxId().type('529982247251').should('have.value', '529.982.247-25');
    taxId().clear().type('abc123').should('have.value', '123');

    // A troca de escopo troca a mascara.
    taxId().clear().type('11222333000');
    cy.get('[data-cy=account-scope]').select('Business');
    taxId().should('have.value', '11.222.333/000');
    taxId().type('181').should('have.value', '11.222.333/0001-81');

    // Apagar o "-" com o cursor logo depois dele apaga o digito antes dele.
    taxId().type('{leftarrow}{leftarrow}{backspace}').should('have.value', '11.222.333/0008-1');
    taxId().clear().trigger('paste', { clipboardData: { getData: () => ' 11.222.333/0001-81 ' } });
    taxId().should('have.value', '11.222.333/0001-81');

    cy.intercept('POST', '**/api/accounts').as('create');
    cy.get('[data-cy=account-submit]').click();
    cy.wait('@create').its('request.body.taxId').should('eq', '11222333000181');
    cy.contains('[data-cy=account-row]', account).find('[data-cy=account-taxid-label]').should('have.text', '11.222.333/0001-81');
  });
});
