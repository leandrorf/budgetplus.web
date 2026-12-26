// DT-6 (ADR-0040 do lrf.budgetplus.api): cada secao tem o seu endereco. Trocar de aba muda o endereco, recarregar abre a
// mesma secao, o voltar e o avancar do navegador trocam de secao, o endereco abre a secao direto e um endereco
// desconhecido cai no Resumo. As passagens entre secoes (aqui, as de Excluir conta) tambem mudam o endereco.
describe('Endereco por secao', () => {
  beforeEach(() => {
    cy.login(Cypress.env('demoEmail'), Cypress.env('demoPassword'));
  });

  /** A aba marcada na barra e a ajuda da tela que esta aberta. */
  const showing = (tab: string, path: string) => {
    cy.location('pathname').should('eq', path);
    cy.get(`[data-cy=tab-${tab}]`).should('have.attr', 'aria-selected', 'true');
    cy.get('[data-cy=page-help]').should('have.attr', 'data-tab', tab);
  };

  it('muda o endereco com a aba, recarrega na mesma secao e volta e avanca pelo navegador', () => {
    cy.visit('/');
    showing('summary', '/');

    cy.get('[data-cy=tab-invoices]').click();
    showing('invoices', '/faturas');
    cy.get('[data-cy=tab-tax]').click();
    showing('tax', '/imposto-de-renda');

    cy.reload();
    cy.get('[data-cy=session-active]', { timeout: 20_000 }).should('be.visible');
    showing('tax', '/imposto-de-renda');

    cy.go('back');
    showing('invoices', '/faturas');
    cy.go('back');
    showing('summary', '/');
    cy.go('forward');
    showing('invoices', '/faturas');
  });

  it('abre a secao pelo endereco, e um endereco desconhecido cai no Resumo', () => {
    cy.visit('/lancamentos');
    showing('transactions', '/lancamentos');
    cy.visit('/metas/');
    showing('goals', '/metas');
    cy.visit('/recorrencias');
    showing('recurrences', '/recorrencias');

    cy.visit('/nao-existe');
    showing('summary', '/');
  });

  it('Excluir conta tem endereco, e os botoes de la levam a secao certa', () => {
    cy.visit('/orcamentos');
    showing('budgets', '/orcamentos');

    cy.get('[data-cy=account-delete]').click();
    cy.location('pathname').should('eq', '/excluir-conta');
    cy.get('[data-cy=delete-account-export-tax]').click();
    showing('tax', '/imposto-de-renda');

    cy.go('back');
    cy.location('pathname').should('eq', '/excluir-conta');
    cy.get('[data-cy=delete-account-cancel]').click();
    showing('summary', '/');
  });
});
