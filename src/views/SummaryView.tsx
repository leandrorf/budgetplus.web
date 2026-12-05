import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Grid from '@mui/material/Grid';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { ApiError } from '../api/client';
import { goalsApi, type MonthlyGoalScopeStatus, type MonthlyGoalSituation, type MonthlyGoalStatus } from '../api/goals';
import { catalogApi, type Person } from '../api/catalog';
import { accountsApi } from '../api/accounts';
import { forecastApi, reportsApi, type AccountBalance, type ReportSummary, type SubcategoryTotal, type TotalByKey } from '../api/reports';
import type { Account } from '../api/types';
import { ACCOUNT_APP } from '../accountApp';
import { DateField, Notice, SelectField, Stat, StatRow, StatusChip, type StatusTone } from '../ui';
import { currentMonth } from '../appDate';

const SCOPE_LABEL: Record<string, string> = {
  Personal: 'Pessoal (PF)',
  Business: 'Empresa (PJ)',
  Unknown: 'Desconhecido',
};

/** MET-8: o mesmo selo da aba Metas. */
const GOAL_SITUATION: Record<MonthlyGoalSituation, { label: string; tone: StatusTone }> = {
  Inside: { label: 'Dentro da meta', tone: 'ok' },
  Attention: { label: 'Atenção', tone: 'attention' },
  Outside: { label: 'Fora da meta', tone: 'outside' },
};

export function SummaryView({ onOpenGoals }: { onOpenGoals?: () => void }) {
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  // MET-8: a meta do mes atual de PF e PJ, num cartao com link para a aba Metas.
  const [goal, setGoal] = useState<MonthlyGoalStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  // CAD-8 (ADR-0030): filtro e quebra por pessoa do "para quem".
  const [personId, setPersonId] = useState('');
  const [people, setPeople] = useState<Person[]>([]);
  // TRF-12 (ADR-0016, regra 12), na aba Resumo desde o MSV-4: o saldo hoje de cada conta ativa, do reporting.
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [balances, setBalances] = useState<Record<string, AccountBalance>>({});

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const month = currentMonth();
      // O saldo das contas falha sozinho: sem ele, o resto do Resumo aparece.
      const [loaded, status, accs, today] = await Promise.all([
        reportsApi.summary({ from: from || undefined, to: to || undefined, personId: personId || undefined }),
        goalsApi.status(month).catch(() => null),
        accountsApi.list().catch(() => [] as Account[]),
        forecastApi.accountBalances().catch(() => [] as AccountBalance[]),
      ]);
      setSummary(loaded);
      setGoal(status);
      setAccounts(accs.filter((a) => a.isActive));
      setBalances(Object.fromEntries(today.map((b) => [b.accountId, b])));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Erro inesperado.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    catalogApi
      .get()
      .then((c) => setPeople(c.people))
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const personLabel = (id: string | null) => (id ? (people.find((p) => p.id === id)?.name ?? 'Pessoa removida') : 'Sem pessoa');

  const money = (value: number, currency: string) =>
    value.toLocaleString('pt-BR', { style: 'currency', currency: currency || 'BRL' });

  return (
    <section>
      <Typography variant="h2" component="h2" sx={{ mb: 2 }}>
        Resumo
      </Typography>

      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center', mb: 2 }}>
        <DateField label="De" value={from} onChange={setFrom} sx={{ width: 170 }} />
        <DateField label="Até" value={to} onChange={setTo} sx={{ width: 170 }} />
        {people.length > 0 && (
          <SelectField dataCy="summary-person" label="Para quem" value={personId} onChange={setPersonId} sx={{ width: 200 }}>
            <option value="">Todos</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </SelectField>
        )}
        <Button variant="contained" onClick={() => void load()} data-cy="summary-apply">
          Aplicar
        </Button>
      </Stack>

      {error && <Notice severity="error">{error}</Notice>}
      {loading ? (
        <Typography>Carregando…</Typography>
      ) : summary ? (
        <>
          <StatRow dataCy="summary-stats">
            <Stat label="Gastos" value={money(summary.totalExpense, summary.currency)} tone="expense" dataCy="stat-expense" />
            <Stat label="Receitas" value={money(summary.totalIncome, summary.currency)} tone="income" dataCy="stat-income" />
            <Stat label="Saldo" value={money(summary.net, summary.currency)} tone={summary.net >= 0 ? 'income' : 'expense'} dataCy="stat-net" />
            <Stat label="Lançamentos" value={String(summary.count)} dataCy="stat-count" />
          </StatRow>

          {accounts.length > 0 && <AccountBalances accounts={accounts} balances={balances} />}

          {goal && (goal.personal.situation || goal.business.situation) && (
            <Box data-cy="summary-goal" sx={{ mb: 3 }}>
              <Typography variant="h3" component="h3" sx={{ mb: 1 }}>
                Meta do mês
              </Typography>
              <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 1 }}>
                {[goal.personal, goal.business]
                  .filter((s) => s.situation)
                  .map((s) => (
                    <GoalLine key={s.scope} status={s} money={(v) => money(v, 'BRL')} />
                  ))}
              </Box>
              {onOpenGoals && (
                <Button variant="text" data-cy="summary-goal-open" onClick={onOpenGoals} sx={{ mt: 1, px: 0 }}>
                  ver metas
                </Button>
              )}
            </Box>
          )}

          <Grid container spacing={1.5}>
            <Breakdown
              title="Por categoria"
              items={summary.byCategory}
              subcategories={summary.bySubcategory}
              currency={summary.currency}
              money={money}
              cy="by-category"
            />
            <Breakdown
              title="Por escopo (PF/PJ)"
              items={summary.byScope.map((s) => ({ key: SCOPE_LABEL[s.key] ?? s.key, total: s.total }))}
              currency={summary.currency}
              money={money}
              cy="by-scope"
            />
            <Breakdown title="Por meio de pagamento" items={summary.byPaymentMethod} currency={summary.currency} money={money} cy="by-payment-method" />
            {(summary.byPerson ?? []).some((p) => p.personId) && (
              <Breakdown
                title="Por pessoa"
                items={(summary.byPerson ?? []).map((p) => ({ key: personLabel(p.personId), total: p.total }))}
                currency={summary.currency}
                money={money}
                cy="by-person"
              />
            )}
          </Grid>

          {summary.scopeTransfers.length > 0 && (
            // TRF-4 (ADR-0016, regra 5): fora dos totais e das categorias; não é receita nem gasto.
            <Paper variant="outlined" data-cy="summary-scope-transfers" sx={{ p: 2, mt: 1.5 }}>
              <Typography variant="h3" component="h3" sx={{ mb: 1 }}>
                Transferências entre PF e PJ
              </Typography>
              <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 0.5 }}>
                {summary.scopeTransfers.map((t) => (
                  <Box component="li" key={t.scope} data-cy="summary-scope-transfer" data-scope={t.scope}>
                    <strong>{SCOPE_LABEL[t.scope] ?? t.scope}</strong>: recebeu {money(t.received, summary.currency)}, enviou{' '}
                    {money(t.sent, summary.currency)}
                  </Box>
                ))}
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                Dinheiro que mudou de escopo: não entra em gastos, receitas nem categorias.
              </Typography>
            </Paper>
          )}
        </>
      ) : null}
    </section>
  );
}

function Breakdown({
  title,
  items,
  subcategories,
  currency,
  money,
  cy,
}: {
  title: string;
  items: TotalByKey[];
  /** CAD-8: as subcategorias de cada item (só quando a categoria tem alguma). */
  subcategories?: SubcategoryTotal[];
  currency: string;
  money: (v: number, c: string) => string;
  cy?: string;
}) {
  const subsOf = (key: string) => {
    const subs = (subcategories ?? []).filter((s) => s.category === key);
    return subs.some((s) => s.subcategory) ? subs : [];
  };
  return (
    <Grid size={{ xs: 12, md: 4 }}>
      <Paper variant="outlined" data-cy={cy} sx={{ p: 2, height: '100%' }}>
        <Typography variant="h3" component="h3" sx={{ mb: 1 }}>
          {title}
        </Typography>
        {items.length === 0 ? (
          <Typography color="text.secondary">—</Typography>
        ) : (
          <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
            {items.map((i) => (
              <Box
                component="li"
                key={i.key}
                data-key={i.key}
                sx={{ display: 'flex', py: 0.75, fontSize: '0.9rem' }}
              >
                <Box sx={{ flex: 1 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
                    <span>{i.key}</span>
                    <Box component="strong" sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                      {money(i.total, currency)}
                    </Box>
                  </Box>
                  {subsOf(i.key).map((s) => (
                    <Box
                      key={s.subcategory ?? ''}
                      data-cy="by-subcategory"
                      data-subcategory={s.subcategory ?? ''}
                      sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, pl: 2, color: 'text.secondary', fontSize: '0.85rem' }}
                    >
                      <span>› {s.subcategory ?? 'sem subcategoria'}</span>
                      <Box component="span" sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        {money(s.total, currency)}
                      </Box>
                    </Box>
                  ))}
                </Box>
              </Box>
            ))}
          </Box>
        )}
      </Paper>
    </Grid>
  );
}

/**
 * O saldo no fim de hoje de cada conta: o informado mais o que entrou e saiu depois dele. Sem saldo informado, um link
 * para informar em Minha conta.
 */
function AccountBalances({ accounts, balances }: { accounts: Account[]; balances: Record<string, AccountBalance> }) {
  return (
    <Box data-cy="summary-balances" sx={{ mb: 3 }}>
      <Typography variant="h3" component="h3" sx={{ mb: 1 }}>
        Saldo das contas hoje
      </Typography>
      <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 0.5 }}>
        {accounts.map((a) => {
          const balance = balances[a.id]?.balance ?? null;
          const money = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: a.currency || 'BRL' });
          return (
            <Box
              component="li"
              key={a.id}
              data-cy="summary-balance"
              data-account={a.name}
              sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, maxWidth: 480, fontSize: '0.9rem' }}
            >
              <span>
                {a.name}{' '}
                <Box component="span" sx={{ color: 'text.secondary' }}>
                  ({a.scope === 'Business' ? 'PJ' : 'PF'})
                </Box>
              </span>
              {balance !== null ? (
                <Box
                  component="strong"
                  data-cy="account-balance-today"
                  title={a.openingBalanceOn ? `Informado: ${money(a.openingBalance!)} no fim de ${dateLabel(a.openingBalanceOn)}` : undefined}
                  sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', color: balance < 0 ? 'error.main' : undefined }}
                >
                  {money(balance)}
                </Box>
              ) : a.openingBalance === null ? (
                <Box component="a" href={ACCOUNT_APP.accounts} data-cy="summary-balance-inform" sx={{ color: 'primary.main', whiteSpace: 'nowrap' }}>
                  informar o saldo
                </Box>
              ) : (
                <Box component="span" sx={{ color: 'text.secondary' }}>
                  —
                </Box>
              )}
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}

/** `2026-11-10` → `10/11/2026`. */
function dateLabel(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function GoalLine({ status, money }: { status: MonthlyGoalScopeStatus; money: (v: number) => string }) {
  const situation = GOAL_SITUATION[status.situation!];
  return (
    <Box
      component="li"
      data-cy={`summary-goal-${status.scope}`}
      data-situation={status.situation}
      sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}
    >
      <span>{status.scope === 'business' ? 'Empresa (PJ)' : 'Pessoal (PF)'}</span>
      <StatusChip tone={situation.tone} label={situation.label} />
      <span>ainda pode gastar {money(status.canStillSpend ?? 0)}</span>
    </Box>
  );
}
