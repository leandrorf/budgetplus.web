import { Fragment, useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { CATALOG_ERRORS, catalogApi, type Catalog, type CatalogCategory, type CatalogSubcategory, type Person } from '../api/catalog';
import { ApiError } from '../api/client';
import { Field, Notice, RowForm, TableBox, TextAction } from '../ui';

function messageOf(err: unknown): string {
  if (err instanceof ApiError) return CATALOG_ERRORS[err.code] ?? err.message;
  return err instanceof Error ? err.message : 'Erro inesperado.';
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });

/**
 * CAD-8 (ADR-0030 do lrf.budgetplus.api): o cadastro de categorias (com uma camada de subcategorias) e de pessoas
 * ("para quem"). Arquivar tira da lista de escolha sem mexer nos lançamentos. Renomear uma categoria de topo segue
 * pelo "renomear / juntar" de Categorias em uso, que também ajusta orçamentos e regras.
 */
export function CategoryCatalog() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [newCategory, setNewCategory] = useState('');
  const [newPerson, setNewPerson] = useState('');
  const [openCategory, setOpenCategory] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  async function load() {
    try {
      setCatalog(await catalogApi.get());
    } catch (err) {
      setError(messageOf(err));
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function run(action: () => Promise<unknown>, done?: string) {
    setError(null);
    setNotice(null);
    try {
      await action();
      if (done) setNotice(done);
      await load();
      return true;
    } catch (err) {
      setError(messageOf(err));
      return false;
    }
  }

  async function addCategory() {
    const name = newCategory.trim();
    if (await run(() => catalogApi.createCategory(name), `Categoria "${name}" cadastrada.`)) setNewCategory('');
  }

  async function addPerson() {
    const name = newPerson.trim();
    if (await run(() => catalogApi.createPerson(name), `"${name}" cadastrado(a) em "para quem".`)) setNewPerson('');
  }

  const categories = (catalog?.categories ?? []).filter((c) => showArchived || !c.archived).sort(byName);
  const people = (catalog?.people ?? []).filter((p) => showArchived || !p.archived).sort(byName);
  const archivedCount =
    (catalog?.categories ?? []).filter((c) => c.archived).length + (catalog?.people ?? []).filter((p) => p.archived).length;

  return (
    <Box sx={{ mt: 4 }} data-cy="catalog">
      <Typography variant="h3" component="h3" sx={{ mb: 1 }}>
        Cadastro de categorias
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        As categorias e subcategorias que aparecem para escolher no lançamento. Um nome novo digitado no lançamento também
        entra aqui. Arquivar tira da lista de escolha sem mudar os lançamentos já feitos.
      </Typography>
      {error && (
        <Notice severity="error" dataCy="catalog-error" onClose={() => setError(null)}>
          {error}
        </Notice>
      )}
      {notice && (
        <Notice severity="success" dataCy="catalog-done" onClose={() => setNotice(null)}>
          {notice}
        </Notice>
      )}

      <RowForm dataCy="catalog-category-form" onSubmit={() => void addCategory()}>
        <Field
          dataCy="catalog-category-name"
          label="Nova categoria"
          value={newCategory}
          onChange={setNewCategory}
          required
          slotProps={{ htmlInput: { maxLength: 60, autoComplete: 'off' } }}
        />
        <Button type="submit" variant="contained" data-cy="catalog-category-add" sx={{ height: 40 }}>
          Cadastrar
        </Button>
        {archivedCount > 0 && (
          <Button data-cy="catalog-show-archived" onClick={() => setShowArchived(!showArchived)} sx={{ height: 40 }}>
            {showArchived ? 'Esconder arquivadas' : `Mostrar arquivadas (${archivedCount})`}
          </Button>
        )}
      </RowForm>

      {catalog === null ? (
        <Typography color="text.secondary">Carregando…</Typography>
      ) : categories.length === 0 ? (
        <Typography color="text.secondary">Nenhuma categoria cadastrada.</Typography>
      ) : (
        <TableBox>
          <Table size="small" data-cy="catalog-categories">
            <TableHead>
              <TableRow>
                <TableCell>Categoria</TableCell>
                <TableCell>Subcategorias</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {categories.map((c) => (
                <CategoryRow
                  key={c.id}
                  category={c}
                  showArchived={showArchived}
                  open={openCategory === c.id}
                  onToggle={() => setOpenCategory(openCategory === c.id ? null : c.id)}
                  run={run}
                />
              ))}
            </TableBody>
          </Table>
        </TableBox>
      )}

      <Typography variant="h3" component="h3" sx={{ mt: 4, mb: 1 }}>
        Para quem
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        As pessoas para escolher no campo opcional "para quem" do lançamento (você, filhos, cônjuge, a empresa…). O Resumo
        mostra o gasto de cada uma.
      </Typography>
      <RowForm dataCy="catalog-person-form" onSubmit={() => void addPerson()}>
        <Field
          dataCy="catalog-person-name"
          label="Nova pessoa"
          value={newPerson}
          onChange={setNewPerson}
          required
          slotProps={{ htmlInput: { maxLength: 60, autoComplete: 'off' } }}
        />
        <Button type="submit" variant="contained" data-cy="catalog-person-add" sx={{ height: 40 }}>
          Cadastrar
        </Button>
      </RowForm>
      {catalog !== null && people.length === 0 ? (
        <Typography color="text.secondary">Nenhuma pessoa cadastrada.</Typography>
      ) : (
        <TableBox>
          <Table size="small" data-cy="catalog-people">
            <TableBody>
              {people.map((p) => (
                <PersonRow key={p.id} person={p} run={run} />
              ))}
            </TableBody>
          </Table>
        </TableBox>
      )}
    </Box>
  );
}

type Run = (action: () => Promise<unknown>, done?: string) => Promise<boolean>;

function CategoryRow({
  category,
  showArchived,
  open,
  onToggle,
  run,
}: {
  category: CatalogCategory;
  showArchived: boolean;
  open: boolean;
  onToggle: () => void;
  run: Run;
}) {
  const [newSub, setNewSub] = useState('');
  const subs = category.subcategories.filter((s) => showArchived || !s.archived).sort(byName);

  async function addSub() {
    const name = newSub.trim();
    if (await run(() => catalogApi.createCategory(name, category.id), `Subcategoria "${name}" cadastrada em "${category.name}".`))
      setNewSub('');
  }

  return (
    <Fragment>
      <TableRow data-cy="catalog-category-row" data-category={category.name}>
        <TableCell sx={{ color: category.archived ? 'text.secondary' : undefined }}>
          {category.name}
          {category.archived && ' (arquivada)'}
        </TableCell>
        <TableCell>
          <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
            {subs.map((s) => (
              <Chip
                key={s.id}
                size="small"
                label={s.name}
                variant={s.archived ? 'outlined' : 'filled'}
                data-cy="catalog-subcategory-chip"
              />
            ))}
          </Stack>
        </TableCell>
        <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
          <TextAction data-cy="catalog-category-open" onClick={onToggle}>
            {open ? 'fechar' : 'subcategorias'}
          </TextAction>
          <TextAction
            danger={!category.archived}
            data-cy="catalog-category-archive"
            onClick={() =>
              void run(
                () => catalogApi.setCategoryArchived(category.id, !category.archived),
                category.archived ? `"${category.name}" voltou para a lista.` : `"${category.name}" arquivada.`,
              )
            }
          >
            {category.archived ? 'desarquivar' : 'arquivar'}
          </TextAction>
        </TableCell>
      </TableRow>
      {open && (
        <TableRow data-cy="catalog-subcategory-panel">
          <TableCell colSpan={3}>
            <RowForm dataCy="catalog-subcategory-form" onSubmit={() => void addSub()}>
              <Field
                dataCy="catalog-subcategory-name"
                label={`Nova subcategoria de "${category.name}"`}
                value={newSub}
                onChange={setNewSub}
                required
                slotProps={{ htmlInput: { maxLength: 60, autoComplete: 'off' } }}
              />
              <Button type="submit" variant="outlined" data-cy="catalog-subcategory-add" sx={{ height: 40 }}>
                Adicionar
              </Button>
            </RowForm>
            {subs.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                Sem subcategorias. Elas são opcionais.
              </Typography>
            ) : (
              <Table size="small">
                <TableBody>
                  {subs.map((s) => (
                    <SubcategoryRow key={s.id} sub={s} run={run} />
                  ))}
                </TableBody>
              </Table>
            )}
          </TableCell>
        </TableRow>
      )}
    </Fragment>
  );
}

function SubcategoryRow({ sub, run }: { sub: CatalogSubcategory; run: Run }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(sub.name);

  async function rename() {
    const target = name.trim();
    const ok = await run(
      () => catalogApi.renameSubcategory(sub.id, target),
      `Subcategoria agora é "${target}". Lançamentos e recorrências com "${sub.name}" foram ajustados.`,
    );
    if (ok) setEditing(false);
  }

  return (
    <TableRow data-cy="catalog-subcategory-row" data-subcategory={sub.name}>
      <TableCell sx={{ color: sub.archived ? 'text.secondary' : undefined }}>
        {editing ? (
          <RowForm dataCy="catalog-subcategory-rename-form" onSubmit={() => void rename()}>
            <Field
              dataCy="catalog-subcategory-rename"
              label="Novo nome"
              value={name}
              onChange={setName}
              required
              slotProps={{ htmlInput: { maxLength: 60, autoComplete: 'off' } }}
            />
            <Button type="submit" variant="outlined" data-cy="catalog-subcategory-rename-save" sx={{ height: 40 }}>
              Salvar
            </Button>
          </RowForm>
        ) : (
          <>
            {sub.name}
            {sub.archived && ' (arquivada)'}
          </>
        )}
      </TableCell>
      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
        <TextAction
          data-cy="catalog-subcategory-edit"
          onClick={() => {
            setName(sub.name);
            setEditing(!editing);
          }}
        >
          {editing ? 'cancelar' : 'renomear'}
        </TextAction>
        <TextAction
          danger={!sub.archived}
          data-cy="catalog-subcategory-archive"
          onClick={() =>
            void run(
              () => catalogApi.setCategoryArchived(sub.id, !sub.archived),
              sub.archived ? `"${sub.name}" voltou para a lista.` : `"${sub.name}" arquivada.`,
            )
          }
        >
          {sub.archived ? 'desarquivar' : 'arquivar'}
        </TextAction>
      </TableCell>
    </TableRow>
  );
}

function PersonRow({ person, run }: { person: Person; run: Run }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(person.name);

  async function rename() {
    const target = name.trim();
    if (await run(() => catalogApi.updatePerson(person.id, { name: target }), `"${person.name}" agora é "${target}".`))
      setEditing(false);
  }

  return (
    <TableRow data-cy="catalog-person-row" data-person={person.name}>
      <TableCell sx={{ color: person.archived ? 'text.secondary' : undefined }}>
        {editing ? (
          <RowForm dataCy="catalog-person-rename-form" onSubmit={() => void rename()}>
            <Field
              dataCy="catalog-person-rename"
              label="Novo nome"
              value={name}
              onChange={setName}
              required
              slotProps={{ htmlInput: { maxLength: 60, autoComplete: 'off' } }}
            />
            <Button type="submit" variant="outlined" data-cy="catalog-person-rename-save" sx={{ height: 40 }}>
              Salvar
            </Button>
          </RowForm>
        ) : (
          <>
            {person.name}
            {person.archived && ' (arquivada)'}
          </>
        )}
      </TableCell>
      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
        <TextAction
          data-cy="catalog-person-edit"
          onClick={() => {
            setName(person.name);
            setEditing(!editing);
          }}
        >
          {editing ? 'cancelar' : 'renomear'}
        </TextAction>
        <TextAction
          danger={!person.archived}
          data-cy="catalog-person-archive"
          onClick={() =>
            void run(
              () => catalogApi.updatePerson(person.id, { archived: !person.archived }),
              person.archived ? `"${person.name}" voltou para a lista.` : `"${person.name}" arquivada.`,
            )
          }
        >
          {person.archived ? 'desarquivar' : 'arquivar'}
        </TextAction>
      </TableCell>
    </TableRow>
  );
}
