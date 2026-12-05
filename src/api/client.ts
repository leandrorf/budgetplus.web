import { getTokens, refresh } from '../auth/oauth';
import { appConfig } from '../runtimeConfig';

// Base das APIs de recurso — por padrao o gateway (entrada unica sob /api/**).
const apiBase = appConfig.apiBaseUrl;

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    /** Campos extras do ProblemDetails (ex.: `lines` na confirmação da importação). */
    public readonly extensions: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface ProblemDetails {
  title?: string;
  detail?: string;
  [extension: string]: unknown;
}

/**
 * Chamada autenticada às APIs. Adiciona o Bearer token e, em caso de 401,
 * tenta renovar uma vez (rotação de refresh token) e repete.
 */
export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await authorizedFetch(path, options);

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  const data = parseJson(text);

  if (!response.ok) {
    throw problemOf(response, data);
  }

  // Sucesso com corpo que nao e JSON: o endereco da API caiu em outra coisa (ex.: o index.html da propria SPA).
  if (data === NOT_JSON) {
    throw new ApiError(response.status, 'invalid_response', 'Resposta inesperada do servidor. Tente de novo em instantes.');
  }

  return data as T;
}

/** CTB-4: baixa um arquivo (ex.: o ZIP da exportação contábil) com a mesma autenticação. */
export async function apiDownload(path: string): Promise<Blob> {
  const response = await authorizedFetch(path);
  if (!response.ok) {
    throw problemOf(response, parseJson(await response.text()));
  }

  return response.blob();
}

const NOT_JSON = Symbol('not-json');

/** Corpo vazio vira `undefined`; corpo que nao e JSON (pagina de erro do proxy, texto puro) vira `NOT_JSON`. */
function parseJson(text: string): unknown {
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return NOT_JSON;
  }
}

function problemOf(response: Response, data: unknown): ApiError {
  const problem = data !== null && typeof data === 'object' ? (data as ProblemDetails) : {};
  const { title, detail, ...extensions } = problem;
  return new ApiError(response.status, title ?? 'error', detail ?? fallbackMessage(response), extensions);
}

/** Sem ProblemDetails (erro do proxy, corpo vazio). Com HTTP/2 o `statusText` vem vazio, entao nao serve de mensagem. */
function fallbackMessage(response: Response): string {
  return response.status >= 500
    ? `O servidor não respondeu como esperado (HTTP ${response.status}). Tente de novo em instantes.`
    : `A requisição falhou (HTTP ${response.status}).`;
}

async function authorizedFetch(path: string, options: RequestInit = {}): Promise<Response> {
  let usedAccessToken: string | undefined;
  const send = async (): Promise<Response> => {
    const tokens = getTokens();
    usedAccessToken = tokens?.accessToken;
    const headers = new Headers(options.headers);
    if (tokens) {
      headers.set('Authorization', `Bearer ${tokens.accessToken}`);
    }
    // FormData (upload): o navegador define o multipart com a fronteira.
    if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    return fetch(`${apiBase}${path}`, { ...options, headers });
  };

  let response = await send();
  // refresh() divide uma renovacao so entre as chamadas que tomam 401 juntas (rotacao com deteccao de reuso).
  if (response.status === 401 && (await refresh(usedAccessToken))) {
    response = await send();
  }

  return response;
}
