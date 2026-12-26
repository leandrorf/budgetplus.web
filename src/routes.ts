// DT-6 (ADR-0040 do lrf.budgetplus.api): cada seção tem o seu endereço, como as abas do lrf.budgetplus.account.web. Recarregar
// abre a mesma seção, o voltar e o avançar do navegador trocam de seção e dá para mandar o link de uma delas. Sem
// biblioteca: o App faz `history.pushState` ao trocar de seção e ouve o `popstate`.
//
// O Resumo é a raiz. Os caminhos não podem colidir com os que o edge e o Ingress mandam para outro lugar (`/api`,
// `/conta`) nem com os que o App trata na subida (`/callback`, `/confirm-email`, `/account-deleted`).

export type Section =
  | 'summary'
  | 'forecast'
  | 'budgets'
  | 'goals'
  | 'invoices'
  | 'transactions'
  | 'recurrences'
  | 'import'
  | 'categories'
  | 'accounting'
  | 'tax'
  // BETA-6: tela fora da barra, aberta pelo botão "Excluir conta".
  | 'delete-account';

const SLUGS: Record<Section, string> = {
  summary: '',
  forecast: 'previsao',
  transactions: 'lancamentos',
  recurrences: 'recorrencias',
  import: 'importar',
  categories: 'categorias',
  budgets: 'orcamentos',
  goals: 'metas',
  invoices: 'faturas',
  accounting: 'contador',
  tax: 'imposto-de-renda',
  'delete-account': 'excluir-conta',
};

export const pathOf = (section: Section): string => `/${SLUGS[section]}`;

/** A seção de um endereço, ou `null` se ele não for de nenhuma (o callback, um endereço errado). */
export function sectionFromPath(path: string): Section | null {
  const slug = path.replace(/^\/+/, '').replace(/\/+$/, '');
  return (Object.keys(SLUGS) as Section[]).find((s) => SLUGS[s] === slug) ?? null;
}
