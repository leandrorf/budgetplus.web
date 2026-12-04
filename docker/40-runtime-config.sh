#!/bin/sh
# ADR-0001: gera /config.js a cada subida do container, com as variaveis APP_* (as que faltarem ficam de fora e a SPA
# usa o padrao). Roda antes do nginx, pelo /docker-entrypoint.d da imagem oficial.
set -eu

target=/usr/share/nginx/html/config.js

# Valor como string JS: escapa barra invertida e aspas; quebra de linha nao e esperada em URL nem em escopo.
esc() { printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g'; }

entry() {
  # $1 = chave na SPA, $2 = valor
  [ -n "$2" ] && printf '  "%s": "%s",\n' "$1" "$(esc "$2")"
  return 0
}

{
  echo "// Gerado ao subir o container (docker/40-runtime-config.sh). Nao edite."
  echo "window.__APP_CONFIG__ = {"
  entry identityAuthority      "${APP_IDENTITY_AUTHORITY:-}"
  entry clientId               "${APP_CLIENT_ID:-}"
  entry redirectUri            "${APP_REDIRECT_URI:-}"
  entry postLogoutRedirectUri  "${APP_POST_LOGOUT_REDIRECT_URI:-}"
  entry scope                  "${APP_SCOPE:-}"
  entry apiBaseUrl             "${APP_API_BASE_URL:-}"
  entry appTimeZone            "${APP_TIME_ZONE:-}"
  echo "};"
} > "$target"

echo "40-runtime-config.sh: $target gerado"

# ADR-0003: a CSP so deixa a SPA chamar a propria origem, o provedor e o gateway. Os dois ultimos vem das mesmas
# variaveis do /config.js (com os mesmos padroes do src/runtimeConfig.ts), entao o connect-src e gerado aqui.
# Valor que nao e uma URL http(s) para o container: sem ele a SPA nao funcionaria de qualquer jeito.
origin_of() {
  # $1 = nome da variavel, $2 = URL; imprime esquema://host[:porta]
  found=$(printf '%s' "$2" | sed -nE 's#^(https?://[A-Za-z0-9.-]+(:[0-9]+)?)(/.*)?$#\1#p')
  if [ -z "$found" ]; then
    echo "40-runtime-config.sh: $1 nao e uma URL http(s) valida: '$2'" >&2
    exit 1
  fi
  printf '%s' "$found"
}

identity_origin=$(origin_of APP_IDENTITY_AUTHORITY "${APP_IDENTITY_AUTHORITY:-http://localhost:5080}")
api_origin=$(origin_of APP_API_BASE_URL "${APP_API_BASE_URL:-http://localhost:8080}")
csp_target=/etc/nginx/snippets/csp.conf

csp="default-src 'self'"
csp="$csp; script-src 'self'"
# O MUI (emotion) injeta <style> em tempo de execucao e os componentes usam style=: sem nonce, precisa de unsafe-inline.
csp="$csp; style-src 'self' 'unsafe-inline'"
csp="$csp; img-src 'self' data:"
csp="$csp; font-src 'self'"
csp="$csp; connect-src 'self' $identity_origin $api_origin"
# /sw.js e /dev-sw.js so desinstalam o Service Worker de outro projeto (veja public/sw.js).
csp="$csp; worker-src 'self'"
csp="$csp; object-src 'none'"
csp="$csp; base-uri 'self'"
csp="$csp; form-action 'self'"
csp="$csp; frame-ancestors 'none'"

printf 'add_header Content-Security-Policy "%s" always;\n' "$csp" > "$csp_target"

echo "40-runtime-config.sh: $csp_target gerado (connect-src 'self' $identity_origin $api_origin)"
