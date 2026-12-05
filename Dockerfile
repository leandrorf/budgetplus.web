FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
# O Cypress (devDependency) nao roda no build da imagem: sem baixar o binario.
RUN CYPRESS_INSTALL_BINARY=0 npm ci

COPY . .

# Sem VITE_* no build (ADR-0001): a configuracao vem do container em tempo de execucao (/config.js), para a mesma
# imagem servir o ambiente local, o CI e a producao.
RUN npm run build

FROM nginx:1.30-alpine AS final
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
COPY docker/40-runtime-config.sh /docker-entrypoint.d/40-runtime-config.sh
# ADR-0003: cabecalhos de seguranca; a CSP (snippets/csp.conf) e reescrita a cada subida, com o provedor e o gateway.
COPY docker/security-headers.conf /etc/nginx/snippets/security-headers.conf
# O entrypoint da imagem oficial so roda os scripts executaveis; o /config.js e reescrito a cada subida.
RUN chmod +x /docker-entrypoint.d/40-runtime-config.sh \
    && touch /usr/share/nginx/html/config.js \
    && chown nginx:nginx /usr/share/nginx/html/config.js \
    && touch /etc/nginx/snippets/csp.conf \
    && chown nginx:nginx /etc/nginx/snippets/csp.conf
EXPOSE 80
