// MSV-4 (ADR-0035 do lrf.budgetplus.api): Perfil e o cadastro de contas e cartões ficam no front do serviço de contas
// (lrf.budgetplus.account.web), em /conta/ no mesmo domínio. A SPA principal só leva até lá: mesma origem, mesmo login.

export const ACCOUNT_APP = {
  profile: '/conta/perfil',
  accounts: '/conta/contas',
  cards: '/conta/cartoes',
} as const;
