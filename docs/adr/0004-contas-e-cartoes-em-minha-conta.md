# ADR-0004: Contas, cartões e perfil em Minha conta (/conta/)

- **Status:** Aceito
- **Data:** 2026-12-05
- **Decisores:** dono do produto/repositório
- **Relacionados:** ADR-0035 do budgetplus.api (front do serviço de contas em /conta/); ADR-0001 do
  budgetplus.account.web

## Contexto

O cadastro de contas e de cartões, e o perfil novo (nome completo, CPF e moeda padrão), passaram para o front do
serviço de contas, o `budgetplus.account.web`. Ele é servido em `/conta/`, no mesmo domínio desta SPA, e usa o mesmo
login (mesma origem, mesma chave no `sessionStorage`). Ele só fala com a API de contas.

As abas Contas e Cartões desta SPA misturavam o cadastro com dados de outros serviços: o saldo do dia de cada conta
(reporting), o limite disponível e as faturas de cada cartão (reporting e transactions).

## Decisão

1. **Contas e Cartões viram links** para `/conta/contas` e `/conta/cartoes`. Continuam na barra, no mesmo lugar e com
   os mesmos `data-cy` (`tab-accounts`, `tab-cards`), que o `budgetplus.account.web` também usa nas abas dele. O botão
   **Perfil**, no topo, leva a `/conta/perfil`. Para voltar, o "← BudgetPlus" de Minha conta leva à raiz.
2. **Aba Faturas** (`tab-invoices`): a lista dos cartões com o limite e o disponível, e as faturas de cada um (a tela
   que ficava dentro da aba Cartões). Os avisos de fatura abrem esta aba. Cadastrar, editar e desativar cartão ficam em
   Minha conta.
3. **Saldo do dia no Resumo:** o bloco "Saldo das contas hoje" mostra o saldo calculado pelo reporting de cada conta
   ativa. Uma conta sem saldo informado mostra um link para informar em Minha conta. O saldo informado (valor e data)
   fica só em Minha conta.
4. **Primeiros passos e textos de ajuda** apontam para Minha conta nos passos de conta, saldo e cartão.
5. **Cypress:** as specs continuam aqui e passam pelos dois apps. Depois de cadastrar em `/conta/`, uma spec volta
   com `cy.backToApp()` (`cypress/support/commands.ts`). A spec `account-web.cy.ts` cobre o perfil, a navegação entre
   os dois apps e o login feito direto em `/conta/`.

## Consequências

- Cadastrar uma conta ou um cartão recarrega a página ao ir e ao voltar de Minha conta. É o preço de separar os
  fronts; o login não se repete.
- O `npm run dev` daqui serve só a SPA principal: `/conta/` precisa do `edge` do stack (ou do `npm run dev` do
  `budgetplus.account.web`, na porta 5174).
- O E2E exige o stack com os dois fronts (o `edge` na porta 5173).
