# ADR-0003: Cabeçalhos de segurança e CSP gerada na subida do container

- **Status:** Aceito
- **Data:** 2026-12-04
- **Decisores:** dono do produto/repositório
- **Relacionados:** ADR-0001 (configuração em tempo de execução); ADR-0028 do budgetplus.api (produção do beta)

## Contexto

O nginx da imagem servia a SPA sem nenhum cabeçalho de segurança, e o Caddy da produção também não acrescentava
nenhum. A SPA guarda o access token e o refresh token no `sessionStorage`: um script injetado na página (XSS) leria os
dois e mandaria o refresh token para fora. Também nada impedia a SPA de ser embutida num `<iframe>` de outro site
(clickjacking).

O provedor (`lrf.auth.api`) já manda os próprios cabeçalhos nas telas dele. O que faltava era a SPA.

## Decisão

1. **CSP restrita**, montada pelo `docker/40-runtime-config.sh` na subida do container, em
   `/etc/nginx/snippets/csp.conf`:
   - `script-src 'self'`: só os scripts do build e o `/config.js`, sem inline e sem `eval`;
   - `connect-src 'self'` mais a origem de `APP_IDENTITY_AUTHORITY` e a de `APP_API_BASE_URL`, com os mesmos
     padrões do `src/runtimeConfig.ts`. Por isso a CSP é gerada como o `/config.js` (ADR-0001), e não fixa na imagem;
   - `style-src 'self' 'unsafe-inline'`: o MUI (emotion) injeta `<style>` em tempo de execução, e os componentes usam
     o atributo `style`. Tirar o `'unsafe-inline'` exigiria nonce por resposta no emotion e no nginx;
   - `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `worker-src 'self'`
     (o `/sw.js` só desinstala o Service Worker de outro projeto).
2. **Valor inválido impede a subida.** Se a variável não for uma URL `http(s)` simples (com usuário, outro esquema ou
   aspas, por exemplo), o script sai com erro e o container não sobe. Sem uma URL válida a SPA não funcionaria de
   qualquer jeito, e assim nada estranho chega ao cabeçalho.
3. **Demais cabeçalhos fixos**, em `docker/security-headers.conf`: `X-Content-Type-Options: nosniff`,
   `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` (a volta do login traz `?code=` na URL),
   `Permissions-Policy` sem câmera, microfone, localização, pagamento e USB, e
   `Cross-Origin-Opener-Policy: same-origin` (o login e o logout são redirecionamentos, sem popup).
4. **Incluídos em cada `location` do `nginx.conf`, com `always`.** Um `add_header` dentro de uma `location` descarta
   os do `server`, e sem `always` o nginx não os manda nas respostas de erro.
5. **HSTS fica no proxy que termina o TLS** (o Caddy da produção, no budgetplus.api), não aqui: este nginx fala HTTP.
6. **O CI confere a imagem:** sobe o container, confere os cabeçalhos no index, numa rota da SPA, no `/config.js`, num
   asset e num 404, e confere que uma URL inválida impede a subida.

## Consequências

- **Positivas:** um XSS não consegue mandar os tokens para outra origem pelo `fetch` nem carregar script de fora; a
  SPA não pode ser embutida em outro site.
- **Negativas:** o `'unsafe-inline'` em `style-src` continua permitindo injeção de CSS. Biblioteca nova que carregue
  algo de fora (fonte, imagem, script ou API) precisa entrar na CSP, senão o navegador bloqueia. O `npm run dev` (Vite)
  não passa pelo nginx e roda sem CSP: um bloqueio só aparece na imagem.
- **Testes:** o Cypress remove a CSP das respostas, então o E2E não a exercita. A conferência é a do CI (os cabeçalhos)
  e o navegador: a CSP foi testada no Edge com o build servido com ela, sem violações, e com um controle sem
  `'unsafe-inline'`, que o navegador bloqueou.
