// Configuracao em tempo de execucao (src/runtimeConfig.ts). Este arquivo vale so no `npm run dev`: na imagem, o
// container o reescreve ao subir com as variaveis APP_* (docker/40-runtime-config.sh). Vazio: valem as VITE_* e os
// padroes do stack local.
window.__APP_CONFIG__ = {};
