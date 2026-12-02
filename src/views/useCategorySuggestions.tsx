import { useCallback, useEffect, useState } from 'react';
import { budgetsApi } from '../api/budgets';
import { catalogApi, catalogKey, type Catalog, type Person } from '../api/catalog';

const byName = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' });

/**
 * BDG-7: categorias para sugerir no campo de categoria (continua aceitando texto livre: o nome novo entra no
 * cadastro ao salvar). CAD-8 (ADR-0030): a lista vem do cadastro (sem as arquivadas), que também traz as
 * subcategorias e as pessoas do "para quem". Sem o cadastro, usa as categorias já usadas. Sugestão é conveniência: se
 * a busca falhar, o formulário segue sem ela.
 */
export function useCategorySuggestions() {
  const [categories, setCategories] = useState<string[]>([]);
  const [catalog, setCatalog] = useState<Catalog | null>(null);

  const reloadCatalog = useCallback(async () => {
    try {
      const result = await catalogApi.get();
      setCatalog(result);
      setCategories(result.categories.filter((c) => !c.archived).map((c) => c.name).sort(byName));
    } catch {
      budgetsApi
        .categories()
        .then((result) => setCategories(result))
        .catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    void reloadCatalog();
  }, [reloadCatalog]);

  // A categoria recém-usada entra na hora (o cadastro a recebe ao salvar).
  const remember = useCallback((category: string) => {
    const trimmed = category.trim();
    if (!trimmed) return;
    setCategories((current) =>
      current.some((c) => catalogKey(c) === catalogKey(trimmed)) ? current : [...current, trimmed].sort(byName),
    );
  }, []);

  const people: Person[] = catalog?.people ?? [];
  return { categories, remember, catalog, people, reloadCatalog };
}

export function CategoryDatalist({ id, categories }: { id: string; categories: string[] }) {
  return (
    <datalist id={id} data-cy={id}>
      {categories.map((c) => (
        <option key={c} value={c} />
      ))}
    </datalist>
  );
}
