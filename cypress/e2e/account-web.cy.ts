// MSV-4 (ADR-0035 do lrf.budgetplus.api, ADR-0001 do lrf.budgetplus.account.web): Perfil, Contas e Cartoes vivem no front do
// servico de contas, em /conta/ na mesma origem da SPA principal. O login e o mesmo: quem entrou na SPA principal abre
// /conta/ sem passar pelo provedor; quem abre /conta/ direto entra e volta para a tela que pediu.
describe('Minha conta em /conta/', () => {
  let stamp = 0;

  describe('com o login da SPA principal', () => {
    beforeEach(() => {
      stamp = Date.now();
      cy.login(Cypress.env('demoEmail'), Cypress.env('demoPassword'));
    });

    it('salva o perfil: recusa CPF invalido, guarda os digitos e mostra com mascara', () => {
      cy.visit('/conta/perfil');
      cy.get('[data-cy=profile-form]').should('be.visible');
      cy.get('[data-cy=tab-profile]').should('have.attr', 'aria-selected', 'true');

      // DT-3: o campo confere o digito verificador; o formulario nao envia (a API tambem recusa).
      cy.intercept('PUT', '**/api/profile/me').as('saveProfile');
      cy.get('[data-cy=profile-full-name]').clear().type(`Pessoa E2E ${stamp}`);
      cy.get('[data-cy=profile-cpf]').clear().type('529.982.247-24').should(($input) => {
        expect(($input[0] as HTMLInputElement).validationMessage).to.equal('CPF com dígito verificador errado: confira o número.');
      });
      cy.get('[data-cy=profile-save]').click();
      cy.get('[data-cy=profile-saved]').should('not.exist');

      cy.get('[data-cy=profile-cpf]').clear().type('52998224725');
      cy.get('[data-cy=profile-currency]').select('BRL');
      cy.get('[data-cy=profile-save]').click();
      // O primeiro pedido que sai ja e o do CPF certo: o do CPF errado nao saiu.
      cy.wait('@saveProfile').its('request.body.cpf').should('eq', '52998224725');
      cy.get('[data-cy=profile-saved]').should('be.visible');
      cy.get('[data-cy=profile-cpf]').should('have.value', '529.982.247-25');

      cy.reload();
      cy.get('[data-cy=profile-full-name]').should('have.value', `Pessoa E2E ${stamp}`);
      cy.get('[data-cy=profile-cpf]').should('have.value', '529.982.247-25');
    });

    it('cadastra conta com o CPF do perfil e cartao, trocando de aba pelo endereco', () => {
      const [account, card] = [`E2E Conta ${stamp}`, `E2E Cartao ${stamp}`];
      cy.visit('/conta/contas');
      cy.window().then((win) =>
        cy.request({
          method: 'PUT',
          url: `${Cypress.env('gatewayUrl')}/api/profile/me`,
          headers: { Authorization: `Bearer ${accessToken(win)}` },
          body: { fullName: 'Pessoa E2E', cpf: '52998224725', defaultCurrency: 'BRL' },
        }),
      );
      cy.reload();
      cy.get('[data-cy=account-name]').type(account);
      cy.get('[data-cy=account-taxid-from-profile]').click();
      cy.get('[data-cy=account-taxid]').should('have.value', '529.982.247-25');
      cy.get('[data-cy=account-submit]').click();
      cy.contains('[data-cy=account-row]', account).should('contain', '529.982.247-25').and('contain', 'BRL');

      cy.get('[data-cy=tab-cards]').click();
      cy.location('pathname').should('eq', '/conta/cartoes');
      cy.get('[data-cy=card-account]').select(account);
      cy.get('[data-cy=card-label]').type(card);
      cy.get('[data-cy=card-lastfour]').type('4242');
      cy.get('[data-cy=card-limit]').type('3000');
      cy.get('[data-cy=card-submit]').click();
      cy.contains('[data-cy=card-row]', card).should('contain', '4242').and('contain', account);

      // Voltar e avancar do navegador trocam a aba.
      cy.go('back');
      cy.location('pathname').should('eq', '/conta/contas');
      cy.get('[data-cy=accounts-table]').should('be.visible');
    });

    // ADR-0004 do lrf.budgetplus.account.api: o banco da conta vem do catalogo do Banco Central, pela busca por nome ou
    // codigo; e opcional e pode ser trocado ou tirado na propria linha.
    it('escolhe o banco da conta pela busca, troca e tira na linha', () => {
      const account = `E2E Banco ${stamp}`;
      const row = () => cy.contains('[data-cy=account-row]', account);
      cy.visit('/conta/contas');
      cy.get('[data-cy=account-name]').type(account);
      cy.get('[data-cy=account-bank]').type('itau');
      cy.contains('[data-cy=bank-option]', '341 · ').click();
      cy.get('[data-cy=account-submit]').click();
      row().find('[data-cy=account-bank-value]').should('have.text', '341 · ITAÚ UNIBANCO S.A.');

      row().find('[data-cy=account-bank-edit]').click();
      cy.get('[data-cy=account-bank-edit-input]').clear().type('260');
      cy.contains('[data-cy=bank-option]', '260 · ').click();
      cy.get('[data-cy=account-bank-save]').click();
      row().find('[data-cy=account-bank-value]').should('contain', '260 · NU PAGAMENTOS');

      row().find('[data-cy=account-bank-clear]').click();
      row().find('[data-cy=account-bank-value]').should('not.exist');
      row().find('[data-cy=account-bank-edit]').should('have.text', 'informar');
    });

    it('volta para a SPA principal com a sessao aberta', () => {
      cy.visit('/conta/cartoes');
      cy.get('[data-cy=cards-table], [data-cy=card-form]').should('exist');
      cy.get('[data-cy=app-name]').click();
      cy.location('pathname').should('eq', '/');
      cy.get('[data-cy=session-active]').should('be.visible');
    });
  });

  it('sem sessao, entra pelo provedor e volta para a tela que pediu', () => {
    cy.visit('/conta/cartoes');
    cy.get('[data-cy=login]').click();
    cy.origin(Cypress.env('identityUrl'), { args: { email: Cypress.env('demoEmail'), password: Cypress.env('demoPassword') } }, ({ email, password }) => {
      cy.get('#email').type(email);
      cy.get('#password').type(password, { log: false });
      cy.get('button[type=submit]').click();
    });
    cy.location('pathname', { timeout: 30_000 }).should('eq', '/conta/cartoes');
    cy.get('[data-cy=tab-cards]').should('have.attr', 'aria-selected', 'true');

    // O login feito em /conta/ vale tambem na SPA principal (mesma origem, mesma aba).
    cy.visit('/');
    cy.get('[data-cy=session-active]').should('be.visible');
  });
});

/** O access token que as duas SPAs dividem no sessionStorage. */
function accessToken(win: Window): string {
  return (JSON.parse(win.sessionStorage.getItem('expense.tokens') ?? '{}') as { accessToken: string }).accessToken;
}
