# ADR-0001: Repositório próprio e configuração em tempo de execução

- **Status:** Aceito
- **Data:** 2026-12-02
- **Decisores:** dono do produto/repositório
- **Relacionados:** ADR-0029 do budgetplus.api (separação do monorepo expense.tracking)

## Contexto

A SPA vivia em `apps/web` do monorepo `expense.tracking`, e o compose construía a imagem com a configuração gravada no
build (`VITE_*`: provedor, cliente OAuth, gateway, fuso). O produto foi separado em dois repositórios, `budgetplus.api`
e `budgetplus.web`. Separados, o backend não constrói mais a SPA: ele consome uma imagem publicada. Com a
configuração no build, seria preciso uma imagem por ambiente (local, CI, produção).

## Decisão

1. **Repositório próprio**, com o histórico de `apps/web` (via `git filter-repo`).
2. **Imagem publicada por tag:** `vX.Y.Z` publica `ghcr.io/leandrorf/budgetplus.web:X.Y.Z`, sem `latest`. O
   budgetplus.api fixa a versão no compose, como faz com o provedor de identidade.
3. **Configuração em tempo de execução:** o container gera `/config.js` ao subir (`docker/40-runtime-config.sh`), com
   as variáveis `APP_*`. O `index.html` carrega esse arquivo antes do app, e `src/runtimeConfig.ts` lê nesta ordem: o
   valor do container, o `VITE_*` (só no `npm run dev`) e o padrão do stack local. O nginx serve o `/config.js` com
   `no-store`.
4. **E2E (Cypress) aqui, contra o compose do budgetplus.api**, com a imagem do commit. Fica sob demanda até o produto
   ser validado.

## Consequências

- **Positivas:** uma imagem para todos os ambientes; trocar o domínio ou o fuso não exige rebuild; o backend e a SPA
  evoluem e versionam separados.
- **Negativas:** mudar a SPA no stack exige publicar uma versão (ou usar `BUDGETPLUS_WEB_IMAGE` com uma imagem local);
  o `config.js` é uma requisição a mais no carregamento.
