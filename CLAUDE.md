# CLAUDE.md — lrf.budgetplus.web

SPA do BudgetPlus (controle de gastos PF e PJ): React 19 + TypeScript + MUI, servida por nginx. Login OAuth2 +
PKCE no `lrf.auth.api` sem biblioteca (`src/auth/`), APIs pelo gateway do `lrf.budgetplus.api` (`src/api/`).

Faz parte dos repositórios clonados lado a lado na mesma pasta: `lrf.budgetplus.api` (backend, composes, backlog e
a maior parte dos docs), `lrf.budgetplus.web` (este), `lrf.budgetplus.account.api` e `lrf.budgetplus.account.web` (serviço de
contas e o front dele, em `/conta/`) e `lrf.auth.api` (provedor de identidade). O backlog do produto
inteiro está em `../lrf.budgetplus.api/docs/backlog.md`. O monorepo de origem, `expense.tracking`, está arquivado.

## Ao começar uma sessão (em qualquer máquina)

O trabalho em andamento fica no GitHub e nos docs, não na conversa nem na memória local do Claude. Antes de
continuar algo: `git pull` e `gh pr list` nos repositórios, e os itens 🟡 do backlog no `lrf.budgetplus.api`.

## Comandos

```bash
npm ci
npm run typecheck        # app
npm run typecheck:e2e    # specs do Cypress
npm run build            # typecheck + vite build
npm run dev              # http://localhost:5173, com o stack do lrf.budgetplus.api no ar (pare antes o edge; /conta/ fica fora)
npm run e2e              # Cypress headless; exige o stack completo do lrf.budgetplus.api
npm run e2e:clean        # zera o usuário demo (../lrf.budgetplus.api) e roda a suíte
```

O CI (`ci.yml`) roda os dois typechecks, o build, o `npm audit --audit-level=high` e o build da imagem. O E2E
(`e2e.yml`) roda só sob demanda (Actions → E2E → Run workflow) até o produto ser validado.

## Como funciona

- **Configuração em tempo de execução** (ADR-0001): nada de `VITE_*` no build da imagem. O container gera
  `/config.js` com as variáveis `APP_*` ao subir (`docker/40-runtime-config.sh`); `src/runtimeConfig.ts` lê. A mesma
  imagem serve o local, o CI e a produção.
- **Tokens no `sessionStorage`.** O provedor gira o refresh token e trata reuso como roubo: renovações simultâneas
  dividem uma só (`refresh()`), e a troca do code no `/callback` também (`completeLogin()`), por causa do
  `React.StrictMode`.
- **CSP e cabeçalhos de segurança** (ADR-0003): o nginx inclui `docker/security-headers.conf` em cada `location`, e a
  CSP é gerada na subida pelo `docker/40-runtime-config.sh`. Biblioteca nova que carregue algo de fora (fonte, imagem,
  script, API) precisa entrar na CSP. O `npm run dev` e o Cypress não aplicam a CSP: o CI confere os cabeçalhos da
  imagem.
- **Guia de uso** (ADR-0002): textos em `src/onboarding/helpContent.ts`.
- **Endereço por seção** (DT-6, ADR-0040 do `lrf.budgetplus.api`): cada seção tem um caminho em `src/routes.ts` (o Resumo
  é a raiz). Trocar de seção faz `history.pushState`; o voltar e o avançar chegam pelo `popstate`; o login volta para
  a seção de onde saiu. Sem biblioteca de rotas. Caminho novo não pode colidir com `/api` e `/conta` (o edge e o
  Ingress mandam para outro lugar) nem com `/callback`, `/confirm-email` e `/account-deleted` (tratados na subida).
- **Minha conta** (ADR-0004): Perfil e o cadastro de contas e cartões ficam no `lrf.budgetplus.account.web`, em `/conta/`
  no mesmo domínio e com o mesmo login. Aqui, as abas Contas e Cartões e o botão Perfil são links para lá
  (`src/accountApp.ts`); dado de outro serviço (saldo do dia no Resumo, limite disponível e faturas na aba Faturas)
  fica aqui. Não mude a chave dos tokens no `sessionStorage` (`expense.tokens`) sem mudar lá.
- **Arquivos copiados no `lrf.budgetplus.account.web`** (DT-7, ADR-0040 do `lrf.budgetplus.api`): os componentes `Actions`,
  `Field`, `Notice`, `RowForm`, `ScopeSelect`, `Section` e `ThemeToggle` e as máscaras `money.ts` e `taxId.ts` de
  `src/ui/`; o `theme.ts`, o `colorMode.tsx`, o `appVersion.ts` e o `src/api/client.ts`; o login (`src/auth/oauth.ts`
  e `src/auth/pkce.ts`). A lista que vale é a de lá (`build/web-copies.txt`). Uma mudança neles nasce aqui; depois do
  merge, um PR lá traz a cópia (`node build/check-web-copies.mjs --fix`). O CI de lá reprova enquanto a cópia não
  chega. Arquivo novo que os dois apps vão usar entra na lista.
- **Cypress:** atributos `data-cy` nos elementos que os testes usam; não os renomeie sem ajustar as specs. As specs
  também passam por `/conta/` (o E2E exige o `edge` do stack) e voltam com `cy.backToApp()`.

## Regras do repositório

- **Tudo por PR para o `main`.** O ruleset não tem bypass, nem para o dono; o check obrigatório é
  `web (typecheck, build & audit)`. Sem push direto no `main`. **O Claude não faz merge:** abre o PR e espera o dono. Merge é
  squash, com título `<tipo>: <descrição> (#N)`.
- **Antes de apagar uma branch depois de um merge**, confira que o PR está `MERGED`
  (`gh pr view N --json state -q .state`), mesmo que o dono diga que já mergeou.
- **Commits** no padrão Conventional Commits, em português e sem acento no título, com o código do item do backlog
  quando houver (ex.: `(BETA-6.7)`).
- **Docs e ADRs em português**, em `docs/adr/`. A interface também é em português.
- **Release:** a tag `vX.Y.Z` publica `ghcr.io/leandrorf/lrf.budgetplus.web:X.Y.Z` (sem `latest`) e precisa bater com
  o `version` do `package.json`. Depois, um PR no `lrf.budgetplus.api` troca a tag nos dois composes.
- **Nomes internos antigos ficam como estão** até haver uma decisão à parte (ex.: o cliente OAuth
  `expense-tracking-spa`).
