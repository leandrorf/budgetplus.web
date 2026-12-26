// Configuracao da SPA em tempo de execucao (ADR-0001 do lrf.budgetplus.web): a mesma imagem serve o ambiente local, o CI e
// a producao. O container gera /config.js ao subir (docker/40-runtime-config.sh), a partir das variaveis APP_*, e o
// index.html o carrega antes do app. Em `npm run dev` o /config.js e o de public/ (vazio) e valem as VITE_* do .env;
// sem nenhum dos dois, os padroes do stack local.

interface RuntimeConfig {
  identityAuthority?: string;
  clientId?: string;
  redirectUri?: string;
  postLogoutRedirectUri?: string;
  scope?: string;
  apiBaseUrl?: string;
  appTimeZone?: string;
}

declare global {
  interface Window {
    __APP_CONFIG__?: RuntimeConfig;
  }
}

const runtime: RuntimeConfig = (typeof window !== 'undefined' && window.__APP_CONFIG__) || {};

/** O primeiro valor nao vazio: o do container, o do build (VITE_*) ou o padrao. */
function pick(runtimeValue: string | undefined, buildValue: string | undefined, fallback: string): string {
  return runtimeValue?.trim() || buildValue?.trim() || fallback;
}

export const appConfig = {
  identityAuthority: pick(runtime.identityAuthority, import.meta.env.VITE_IDENTITY_AUTHORITY, 'http://localhost:5080'),
  clientId: pick(runtime.clientId, import.meta.env.VITE_CLIENT_ID, 'expense-tracking-spa'),
  redirectUri: pick(runtime.redirectUri, import.meta.env.VITE_REDIRECT_URI, 'http://localhost:5173/callback'),
  // Precisa ser um dos PostLogoutRedirectUris cadastrados do cliente no provedor.
  postLogoutRedirectUri: pick(
    runtime.postLogoutRedirectUri,
    import.meta.env.VITE_POST_LOGOUT_REDIRECT_URI,
    typeof window !== 'undefined' ? `${window.location.origin}/` : 'http://localhost:5173/',
  ),
  scope: pick(runtime.scope, import.meta.env.VITE_SCOPE, 'openid profile expenses.read expenses.write offline_access'),
  // Base das APIs de recurso: o gateway (entrada unica sob /api/**).
  apiBaseUrl: pick(runtime.apiBaseUrl, import.meta.env.VITE_API_BASE_URL, 'http://localhost:8080'),
  // Fuso do "hoje" e do "mes atual": o mesmo APP_TIME_ZONE dos servicos.
  appTimeZone: pick(runtime.appTimeZone, import.meta.env.VITE_APP_TIME_ZONE, 'America/Sao_Paulo'),
};
