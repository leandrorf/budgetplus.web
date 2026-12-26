import { apiFetch } from './client';

// CAD (ADR-0030 do lrf.budgetplus.api): cadastro de categorias, subcategorias e pessoas ("para quem").

export interface CatalogSubcategory {
  id: string;
  name: string;
  archived: boolean;
}

export interface CatalogCategory extends CatalogSubcategory {
  subcategories: CatalogSubcategory[];
}

export interface Person {
  id: string;
  name: string;
  archived: boolean;
}

export interface Catalog {
  categories: CatalogCategory[];
  people: Person[];
}

export interface RenameSubcategoryResult {
  transactions: number;
  recurrences: number;
  /** O nome já era de outra subcategoria: as duas viraram uma. */
  merged: boolean;
}

/** Mensagens das recusas do cadastro, pelo código do problema. */
export const CATALOG_ERRORS: Record<string, string> = {
  'catalog.duplicated': 'Já existe uma com este nome.',
  'catalog.name_required': 'Informe o nome.',
  'catalog.name_too_long': 'O nome deve ter no máximo 60 caracteres.',
  'catalog.subcategory_depth': 'Uma subcategoria não tem subcategorias.',
  'catalog.too_many': 'O cadastro chegou ao limite de categorias.',
  'catalog.use_category_rename': 'Para renomear uma categoria, use "renomear / juntar" em Categorias em uso.',
  'person.duplicated': 'Já existe uma pessoa com este nome.',
  'person.name_required': 'Informe o nome da pessoa.',
  'person.not_found': 'Pessoa não encontrada.',
  'person.archived': 'Esta pessoa está arquivada: desarquive para usar.',
  'person.too_many': 'O cadastro chegou ao limite de pessoas.',
};

const base = '/api/transactions/catalog';

export const catalogApi = {
  get: () => apiFetch<Catalog>(base),

  createCategory: (name: string, parentId?: string) =>
    apiFetch<CatalogSubcategory>(`${base}/categories`, { method: 'POST', body: JSON.stringify({ name, parentId }) }),

  renameSubcategory: (id: string, name: string) =>
    apiFetch<RenameSubcategoryResult>(`${base}/categories/${id}`, { method: 'PUT', body: JSON.stringify({ name }) }),

  setCategoryArchived: (id: string, archived: boolean) =>
    apiFetch<void>(`${base}/categories/${id}/${archived ? 'archive' : 'unarchive'}`, { method: 'POST' }),

  createPerson: (name: string) => apiFetch<Person>(`${base}/people`, { method: 'POST', body: JSON.stringify({ name }) }),

  updatePerson: (id: string, change: { name?: string; archived?: boolean }) =>
    apiFetch<Person>(`${base}/people/${id}`, { method: 'PUT', body: JSON.stringify(change) }),
};

/** Mesma chave do servidor (MatchKey): sem diferença de maiúsculas, acentos e espaços extras. */
export const catalogKey = (name: string | null | undefined) =>
  (name ?? '').normalize('NFD').replace(/\p{M}/gu, '').trim().replace(/\s+/g, ' ').toLowerCase();

/** As subcategorias ativas da categoria (pelo nome, como o lançamento guarda). */
export function subcategoriesOf(catalog: Catalog | null, category: string): string[] {
  const key = catalogKey(category);
  if (!catalog || !key) return [];
  const found = catalog.categories.find((c) => catalogKey(c.name) === key);
  return found ? found.subcategories.filter((s) => !s.archived).map((s) => s.name) : [];
}
