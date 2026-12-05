// GUIA (ADR-0002): ajuda de cada tela (abre na primeira visita, lembra o "Entendi"), botão Ajuda da barra e os
// primeiros passos do Resumo (marcados pelos dados, com "Ir" para a tela do passo).
describe('Guia de uso', () => {
  /** Zera o que o navegador lembra do guia, como num primeiro acesso. */
  function freshGuide() {
    cy.window().then((win) => {
      Object.keys(win.localStorage)
        .filter((k) => k.startsWith('budgetplus.guide.'))
        .forEach((k) => win.localStorage.removeItem(k));
    });
    cy.reload();
    cy.get('[data-cy=session-active]').should('be.visible');
  }

  beforeEach(() => {
    cy.login(Cypress.env('demoEmail'), Cypress.env('demoPassword'));
    cy.visit('/');
    cy.get('[data-cy=session-active]').should('be.visible');
    freshGuide();
  });

  it('abre a ajuda na primeira visita da tela e lembra o "Entendi"', () => {
    cy.get('[data-cy=tab-invoices]').click();
    cy.get('[data-cy=page-help][data-tab=invoices]').should('have.attr', 'data-open', 'true');
    cy.get('[data-cy=page-help]').should('contain', 'Abra as faturas do cartão');
    cy.get('[data-cy=page-help-close]').click();
    cy.get('[data-cy=page-help]').should('have.attr', 'data-open', 'false');

    // De volta à tela (e depois de recarregar): fica recolhida, com o link para abrir.
    cy.get('[data-cy=tab-budgets]').click();
    cy.get('[data-cy=page-help][data-tab=budgets]').should('have.attr', 'data-open', 'true');
    cy.get('[data-cy=tab-invoices]').click();
    cy.get('[data-cy=page-help][data-tab=invoices]').should('have.attr', 'data-open', 'false');
    cy.reload();
    cy.get('[data-cy=tab-invoices]').click();
    cy.get('[data-cy=page-help][data-tab=invoices]').should('have.attr', 'data-open', 'false');

    // O link e o botão Ajuda reabrem.
    cy.get('[data-cy=page-help-open]').click();
    cy.get('[data-cy=page-help]').should('have.attr', 'data-open', 'true');
    cy.get('[data-cy=page-help-close]').click();
    cy.get('[data-cy=help]').click();
    cy.get('[data-cy=page-help]').should('have.attr', 'data-open', 'true');
  });

  it('mostra o nome do produto e a versão do package.json (BETA-5)', () => {
    cy.readFile('package.json').then((pkg: { version: string }) => {
      cy.title().should('eq', 'BudgetPlus');
      cy.get('[data-cy=app-name]')
        .should('have.text', 'BudgetPlus')
        .and('have.attr', 'title', `BudgetPlus ${pkg.version}`);
      cy.get('[data-cy=help]').click();
      cy.get('[data-cy=app-version]').should('have.text', `BudgetPlus versão ${pkg.version}`);
    });
  });

  it('mostra os primeiros passos no Resumo, leva à tela do passo e pode ser ocultado', () => {
    cy.get('[data-cy=getting-started]').should('be.visible');
    cy.get('[data-cy=getting-started-progress]').should('contain', 'de 6');
    // Com os primeiros passos na tela, a ajuda do Resumo começa recolhida.
    cy.get('[data-cy=page-help][data-tab=summary]').should('have.attr', 'data-open', 'false');

    // Cada passo diz se já está feito pelos dados (o demo pode ou não ter contas, conforme as specs que rodaram).
    cy.get('[data-cy^=start-step-]').should('have.length', 6).and('have.attr', 'data-done');

    // Pular um passo opcional e desfazer.
    cy.get('[data-cy=start-step-budget]').then(($step) => {
      if ($step.attr('data-done') === 'true') return;
      cy.get('[data-cy=start-skip-budget]').click();
      cy.get('[data-cy=start-step-budget]').should('have.attr', 'data-skipped', 'true');
      cy.get('[data-cy=start-skip-budget]').click();
      cy.get('[data-cy=start-step-budget]').should('have.attr', 'data-skipped', 'false');
    });

    // MSV-4: contas e cartões se cadastram em Minha conta (/conta/).
    cy.get('[data-cy=start-step-account]').then(($step) => {
      if ($step.attr('data-done') === 'true') return;
      cy.get('[data-cy=start-go-account]').should('have.attr', 'href', '/conta/contas');
    });

    // "Ir" leva à tela do passo, com a ajuda dela aberta.
    cy.get('[data-cy=start-step-transaction]').then(($step) => {
      if ($step.attr('data-done') === 'true') return;
      cy.get('[data-cy=start-go-transaction]').click();
      cy.get('[data-cy=tab-transactions]').should('have.attr', 'aria-selected', 'true');
      cy.get('[data-cy=page-help][data-tab=transactions]').should('have.attr', 'data-open', 'true');
      cy.get('[data-cy=tab-summary]').click();
    });

    // Ocultar some com eles até o botão Ajuda trazer de volta.
    cy.get('[data-cy=getting-started-dismiss]').click();
    cy.get('[data-cy=getting-started]').should('not.exist');
    cy.reload();
    cy.get('[data-cy=summary-stats]').should('be.visible');
    cy.get('[data-cy=getting-started]').should('not.exist');
    cy.get('[data-cy=help]').click();
    cy.get('[data-cy=getting-started]').should('be.visible');
  });
});
