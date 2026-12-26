import { apiFetch } from '../api/client';
import { accountDeletionUrl, beginLogin, forgetTokens } from './oauth';

// BETA-6 (ADR-0031 do lrf.budgetplus.api): excluir a conta. A SPA conduz: a pessoa entra de novo no provedor (prompt=login,
// para os servicos aceitarem o login como recente), a SPA apaga os dados no transactions e no accounts e leva a pessoa a
// pagina de exclusao do provedor, que apaga o login e volta para /account-deleted. O reporting apaga sozinho ao ler o
// evento do transactions.

/** Caminho da SPA para onde o provedor volta depois de excluir a conta (cadastrado no cliente). */
export const ACCOUNT_DELETED_PATH = '/account-deleted';

/** Marca, no navegador, que a pessoa pediu a exclusao e esta entrando de novo para confirmar. */
const PENDING_KEY = 'expense.accountDeletion';

/** Codigo dos servicos quando o login nao e recente (mais de 10 minutos). */
export const RECENT_LOGIN_REQUIRED = 'auth.recent_login_required';

export const isAccountDeletionPending = () => sessionStorage.getItem(PENDING_KEY) === 'reauthenticated';

/** Passo 1: pede o login de novo; na volta (/callback), a exclusao continua. */
export async function startAccountDeletion(): Promise<void> {
  sessionStorage.setItem(PENDING_KEY, 'reauthenticated');
  await beginLogin({ prompt: 'login' });
}

/** Desiste antes de apagar algo (ou depois de uma falha): nada mais acontece sozinho. */
export const cancelAccountDeletion = () => sessionStorage.removeItem(PENDING_KEY);

/**
 * Passo 2: apaga os dados nos servicos. Repetir e seguro (cada servico responde 204 de novo), entao uma falha no meio
 * deixa tentar outra vez.
 */
export async function eraseAppData(): Promise<void> {
  await apiFetch<void>('/api/transactions/me', { method: 'DELETE' });
  await apiFetch<void>('/api/accounts/me', { method: 'DELETE' });
}

/** Passo 3: os dados ja foram; o login sai na pagina do provedor, que confirma e volta para a SPA. */
export function continueAtProvider(): void {
  sessionStorage.removeItem(PENDING_KEY);
  forgetTokens();
  window.location.assign(accountDeletionUrl(ACCOUNT_DELETED_PATH));
}
