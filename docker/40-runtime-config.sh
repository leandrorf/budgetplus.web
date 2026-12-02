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
