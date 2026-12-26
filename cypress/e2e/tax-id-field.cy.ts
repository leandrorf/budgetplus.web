// DT-1: CPF e CNPJ com a mascara enquanto digita (000.000.000-00 e 00.000.000/0000-00), em Minha conta (/conta/,
// lrf.budgetplus.account.web). A mascara segue o escopo da conta, colar aceita o numero com ou sem pontuacao, apagar a
// pontuacao apaga o digito antes dela, e a API recebe so os digitos (a lista mostra formatado).
// DT-3: o CNPJ aceita letras nas 12 primeiras posicoes (em maiusculas) e o campo confere os digitos verificadores.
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

  it('aceita o CNPJ com letras e recusa o documento incompleto ou com o digito verificador errado', () => {
    const account = `E2E CNPJ com letras ${Date.now()}`;
    const message = (text: string) => ($input: JQuery<HTMLElement>) =>
      expect(($input[0] as HTMLInputElement).validationMessage).to.equal(text);
    cy.get('[data-cy=account-name]').type(account);

    cy.get('[data-cy=account-scope]').select('Personal');
    taxId().type('52998224724').should('have.value', '529.982.247-24').and(message('CPF com dígito verificador errado: confira o número.'));
    taxId().clear().type('529982').should(message('Complete o CPF: são 11 números.'));

    // Letra so nas 12 primeiras posicoes: a letra no lugar do digito verificador fica de fora.
    cy.get('[data-cy=account-scope]').select('Business');
    taxId().clear().type('12abc34501dex36').should('have.value', '12.ABC.345/01DE-36')
      .and(message('CNPJ com dígito verificador errado: confira o número.'));
    cy.get('[data-cy=account-submit]').click();
    cy.contains('[data-cy=account-row]', account).should('not.exist');

    taxId().type('{backspace}{backspace}').should(message('Complete o CNPJ: são 14 caracteres.'));
    taxId().type('35').should('have.value', '12.ABC.345/01DE-35').and(message(''));
    cy.intercept('POST', '**/api/accounts').as('create');
    cy.get('[data-cy=account-submit]').click();
    cy.wait('@create').its('request.body.taxId').should('eq', '12ABC34501DE35');
    cy.contains('[data-cy=account-row]', account).find('[data-cy=account-taxid-label]').should('have.text', '12.ABC.345/01DE-35');
  });
});
