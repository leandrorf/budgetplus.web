import { appToday } from '../support/appDate';

// BETA-6.7 (ADR-0031 do lrf.budgetplus.api): uma pessoa nova, com dados, exclui a conta pela tela. Ela entra de novo no
// provedor (prompt=login), a SPA apaga os dados no transactions e no accounts, o provedor apaga o login e volta para
// /account-deleted. Depois ela nao entra mais, os dados nao estao mais la e o e-mail de conta excluida chega no Mailpit.
// Usa uma pessoa propria (cadastro aberto no compose local): o demo e compartilhado pelas specs.
describe('Excluir minha conta', () => {
  const identityUrl = () => Cypress.env('identityUrl') as string;
  const gatewayUrl = () => Cypress.env('gatewayUrl') as string;
  const mailpit = () => Cypress.env('mailpitUrl') as string;
  const password = 'Password123!';
  const pad = (n: number) => String(n).padStart(2, '0');
  const today = appToday();
  const todayIso = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

  /** Espera um e-mail para `to` com o assunto `subject`. */
  const waitForEmail = (to: string, subject: string, attempts = 30): void => {
    cy.request(`${mailpit()}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`).then(({ body }) => {
      if ((body.messages as Array<{ Subject: string }>).some((m) => m.Subject === subject)) {
        return;
      }
      if (attempts <= 1) throw new Error(`Nenhum e-mail "${subject}" para ${to}.`);
      cy.wait(2_000);
      waitForEmail(to, subject, attempts - 1);
    });
  };

  it('apaga os dados e o login, e a pessoa nao entra mais', () => {
    const email = `e2e-exclusao-${Date.now()}@expense.local`;
    cy.request('POST', `${identityUrl()}/account/register`, { email, password, displayName: 'Pessoa que sai' })
      .its('status')
      .should('eq', 201);

    cy.login(email, password);
    cy.visit('/');
    cy.get('[data-cy=session-active]').should('be.visible');

    // Dados da pessoa: uma conta e um lancamento. O token fica para conferir depois que os dados sumiram.
    let token = '';
    cy.window().then((win) => {
      token = JSON.parse(win.sessionStorage.getItem('expense.tokens')!).accessToken as string;
      const headers = { Authorization: `Bearer ${token}` };
      cy.request({ method: 'POST', url: `${gatewayUrl()}/api/accounts`, headers, body: { name: 'Conta que some', scope: 'Personal' } })
        .then(({ body: account }) =>
          cy.request({
            method: 'POST',
            url: `${gatewayUrl()}/api/transactions`,
            headers,
            body: {
              accountId: account.id, type: 'Expense', paymentMethod: 'Pix', description: 'Mercado que some',
              category: 'Alimentacao', amount: 25, currency: 'BRL', occurredOn: todayIso, installments: 1,
            },
          }));
    });

    // A tela explica o que some e so deixa seguir com a confirmacao.
    cy.get('[data-cy=account-delete]').click();
    cy.get('[data-cy=delete-account]').should('contain.text', 'tudo o que você guardou');
    cy.get('[data-cy=delete-account-warning]').should('contain.text', '5 semanas');
    cy.get('[data-cy=delete-account-export-accounting]').should('be.visible');
    cy.get('[data-cy=delete-account-start]').should('be.disabled');
    cy.get('[data-cy=delete-account-understood]').click();
    cy.get('[data-cy=delete-account-start]').should('be.enabled').click();

    // O provedor pede o login de novo, mesmo com a sessao aberta.
    cy.origin(identityUrl(), { args: { email, password } }, ({ email, password }) => {
      cy.get('#email').type(email);
      cy.get('#password').type(password, { log: false });
      cy.get('button[type=submit]').click();
    });

    // A SPA apagou os dados e trouxe a pessoa a confirmacao final do provedor.
    cy.origin(identityUrl(), () => {
      cy.location('pathname', { timeout: 30_000 }).should('eq', '/account/delete');
      cy.get('#delete-confirm').check();
      cy.get('#delete-account').click();
    });

    cy.location('pathname', { timeout: 30_000 }).should('eq', '/account-deleted');
    cy.get('[data-cy=account-deleted]').should('be.visible');
    cy.window().then((win) => expect(win.sessionStorage.getItem('expense.tokens')).to.equal(null));

    // Os dados sumiram (o token de antes ainda e aceito ate expirar, e mostra listas vazias).
    cy.then(() => {
      const headers = { Authorization: `Bearer ${token}` };
      cy.request({ url: `${gatewayUrl()}/api/accounts`, headers }).its('body').should('have.length', 0);
      cy.request({ url: `${gatewayUrl()}/api/transactions`, headers }).its('body').should('have.length', 0);
    });

    // O login nao existe mais.
    cy.request({
      method: 'POST',
      url: `${identityUrl()}/account/login`,
      body: { email, password },
      failOnStatusCode: false,
    }).its('status').should('not.eq', 200);

    waitForEmail(email, 'Sua conta foi excluida');

    cy.get('[data-cy=account-deleted-home]').click();
    cy.get('[data-cy=login]').should('be.visible');
  });
});
