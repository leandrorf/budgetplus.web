# lrf.budgetplus.web

SPA do BudgetPlus (controle financeiro PF e PJ): React 19 + TypeScript + MUI, servida por nginx. Fala com o backend
pelo gateway do [lrf.budgetplus.api](https://github.com/leandrorf/lrf.budgetplus.api) e faz login no provedor
[lrf.auth.api](https://github.com/leandrorf/lrf.auth.api) (OAuth2 Authorization Code + PKCE, sem biblioteca).

Até 2026-12-02 vivia em `apps/web` do monorepo `expense.tracking` (arquivado); o histórico veio junto.

## Como roda

A imagem `ghcr.io/leandrorf/lrf.budgetplus.web:<versão>` é publicada a cada tag `vX.Y.Z` e o `docker-compose.yml` do
lrf.budgetplus.api fixa a versão. A mesma imagem serve o ambiente local, o CI e a produção: a configuração vem do
container, em tempo de execução ([ADR-0001](docs/adr/0001-configuracao-em-tempo-de-execucao.md)). Ao subir, o
container gera o `/config.js` com as variáveis abaixo; as que faltarem usam o padrão do stack local.

| Variável | Padrão | O que é |
|---|---|---|
| `APP_IDENTITY_AUTHORITY` | `http://localhost:5080` | URL do provedor de identidade |
| `APP_CLIENT_ID` | `expense-tracking-spa` | Cliente OAuth da SPA no provedor |
| `APP_REDIRECT_URI` | `http://localhost:5173/callback` | Volta do login (cadastrada no cliente) |
| `APP_POST_LOGOUT_REDIRECT_URI` | a origem da SPA + `/` | Volta do logout (cadastrada no cliente) |
| `APP_SCOPE` | `openid profile expenses.read expenses.write offline_access` | Escopos pedidos |
| `APP_API_BASE_URL` | `http://localhost:8080` | Gateway (as rotas começam em `/api`) |
| `APP_TIME_ZONE` | `America/Sao_Paulo` | Fuso do "hoje" e do "mês atual", o mesmo dos serviços |

O nginx manda cabeçalhos de segurança em todas as respostas ([ADR-0003](docs/adr/0003-cabecalhos-de-seguranca.md)). A
CSP só deixa a SPA chamar a própria origem e as de `APP_IDENTITY_AUTHORITY` e `APP_API_BASE_URL`. Se uma das duas não
for uma URL `http(s)` válida, o container não sobe. Biblioteca nova que carregue algo de fora precisa entrar na CSP
(`docker/40-runtime-config.sh`); o `npm run dev` não passa pelo nginx, então um bloqueio só aparece na imagem.

## Guia de uso

Quem entra pela primeira vez vê no Resumo os **primeiros passos** (conta, saldo, cartão, primeiro gasto,
recorrências, orçamento), marcados pelo que já existe nos dados. Cada tela tem um **"Como usar esta tela"** que abre
sozinho na primeira visita, e o botão **Ajuda** da barra o reabre
([ADR-0002](docs/adr/0002-guia-de-uso-no-app.md)). Os textos ficam em `src/onboarding/helpContent.ts`.

## Excluir minha conta

O botão **Excluir conta** da barra abre a tela que diz o que some, que é na hora e sem volta e que as cópias de segurança
guardam os dados por até 5 semanas, e oferece as exportações antes
([ADR-0031 do lrf.budgetplus.api](https://github.com/leandrorf/lrf.budgetplus.api/blob/main/docs/adr/0031-excluir-minha-conta.md)).
Para seguir, a pessoa entra de novo no provedor (`prompt=login`); na volta, a SPA chama `DELETE /api/transactions/me`
e `DELETE /api/accounts/me` e a leva à página `/account/delete` do provedor, que apaga o login e volta para
`/account-deleted`. Esse endereço (a origem da SPA + `/account-deleted`) precisa estar entre os
`PostLogoutRedirectUris` do cliente. Uma falha no meio deixa tentar de novo; o login velho pede para entrar outra vez.

## Desenvolvimento

Com o stack do lrf.budgetplus.api no ar (`docker compose up -d` lá), a SPA local com recarga automática:

```bash
cp .env.example .env     # ajuste se as portas do stack forem outras (VITE_*, só para o npm run dev)
npm install
npm run dev              # http://localhost:5173 (pare antes o edge do stack, que usa a mesma porta; /conta/ fica fora)
```

Para testar a imagem desta pasta no stack completo, no lrf.budgetplus.api:

```bash
docker build -t lrf.budgetplus.web:local ../lrf.budgetplus.web
BUDGETPLUS_WEB_IMAGE=lrf.budgetplus.web:local docker compose up -d web
```

## Testes EndToEnd (Cypress)

Jornadas reais pela UI, passando também por Minha conta (`/conta/`, do lrf.budgetplus.account.web; ADR-0004): login OAuth2 +
PKCE na tela do provedor (outra origem, via `cy.origin`), contas, gastos (Pix e
cartão), resumo, orçamentos PF e PJ, importação e mais. Exigem o **stack completo no ar** (lrf.budgetplus.api):

```bash
npm install          # instala o Cypress (primeira vez)
npm run e2e          # headless (cypress run)
npm run e2e:open     # interativo (cypress open)
npm run e2e:clean    # zera os dados do usuário demo e roda a suíte inteira
```

O `e2e:reset`/`e2e:clean` usa o `build/reset-demo-data.mjs` do lrf.budgetplus.api, com os dois repositórios clonados lado
a lado (`../lrf.budgetplus.api`). Portas e credenciais padrão (web 5173, identity 5080, usuário demo) estão no
`cypress.config.ts` e podem ser trocadas por env (`E2E_BASE_URL`, `E2E_IDENTITY_URL`, `E2E_DEMO_EMAIL`,
`E2E_DEMO_PASSWORD`).

## CI e versões

- **CI** (`ci.yml`, todo push e PR): typecheck do app e das specs do Cypress, build, `npm audit` (as dependências
  de produção e também as de teste e build, nível `high`) e build da imagem. Os alertas e as correções de segurança
  do Dependabot estão ligados no repositório.
- **Build:** cada tela vem num arquivo próprio, baixado na primeira vez que abre (`lazy()` no `App.tsx`), e React e
  MUI ficam em arquivos separados (`vite.config.ts`), que o navegador guarda entre versões. O JavaScript inicial tem
  cerca de 60 kB (20 kB comprimido), mais as bibliotecas.
- **E2E** (`e2e.yml`): só sob demanda (Actions → E2E → Run workflow) até o produto ser validado. Sobe o compose do
  lrf.budgetplus.api (a ref escolhida) com a imagem deste commit e roda o Cypress.
- **Release** (`release.yml`): a tag `vX.Y.Z` publica `ghcr.io/leandrorf/lrf.budgetplus.web:X.Y.Z`, sem `latest`. Subir a
  versão no lrf.budgetplus.api é um PR que troca a tag no compose.
- **Versão:** o `package.json` é a fonte. Ela entra no build e aparece na ajuda de cada tela ("BudgetPlus versão
  X.Y.Z") e no nome do app no cabeçalho, ao passar o mouse. Para lançar: no PR, `npm version X.Y.Z --no-git-tag-version`;
  depois do merge, a tag `vX.Y.Z` no `main`. O release reprova se a tag não bater com o `package.json`.
- **Dependabot**: npm e GitHub Actions, semanal.
