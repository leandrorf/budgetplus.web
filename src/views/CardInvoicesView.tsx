import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { accountsApi } from '../api/accounts';
import { ApiError } from '../api/client';
import { invoicesApi, type CardLimit } from '../api/reports';
import type { Account, CreditCard } from '../api/types';
import { monthLabel, pendingChanges, todayIso } from '../cardCycle';
import { ACCOUNT_APP } from '../accountApp';
import { InvoicesView } from './InvoicesView';
import { Notice, TableBox } from '../ui';

/**
 * Aba Faturas (MSV-4): os cartões com o limite disponível e as faturas de cada um. O cadastro dos cartões fica em
 * Minha conta (/conta/cartoes, no lrf.budgetplus.account.web).
 *
 * `openInvoice` (NTF-3): fatura que um aviso pediu para abrir; a aba vai direto para ela depois de carregar os cartões.
 */
export function CardInvoicesView({
  openInvoice = null,
  onInvoiceOpened,
  onEditTransaction,
}: {
  openInvoice?: { cardId: string; dueMonth: string } | null;
  onInvoiceOpened?: () => void;
  /** RCN-6: atalho da conferência para editar um lançamento. */
  onEditTransaction?: (transactionId: string) => void;
} = {}) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [cards, setCards] = useState<CreditCard[]>([]);
  // INV-10: limite disponível por cartão (vem do reporting; sem ele, a lista continua funcionando).
  const [limits, setLimits] = useState<Record<string, CardLimit>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // INV-7: cartão cujas faturas estão abertas (a aba mostra a lista ou as faturas).
  const [invoicesOf, setInvoicesOf] = useState<CreditCard | null>(null);
  const [initialDueMonth, setInitialDueMonth] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!openInvoice || cards.length === 0) return;
    const card = cards.find((c) => c.id === openInvoice.cardId);
    if (card) {
      setInitialDueMonth(openInvoice.dueMonth);
      setInvoicesOf(card);
    }
    onInvoiceOpened?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openInvoice, cards]);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [accs, crds] = await Promise.all([accountsApi.list(), accountsApi.listCards()]);
      setAccounts(accs);
      setCards(crds);
      invoicesApi
        .limits()
        .then((list) => setLimits(Object.fromEntries(list.map((l) => [l.cardId, l]))))
        .catch(() => setLimits({}));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Erro inesperado.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const accountName = (id: string) => accounts.find((a) => a.id === id)?.name ?? '—';
  const brl = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  if (invoicesOf) {
    // Ao voltar, recarrega: um pagamento feito na fatura muda o limite disponível.
    return (
      <InvoicesView
        key={`${invoicesOf.id}:${initialDueMonth ?? ''}`}
        card={invoicesOf}
        accounts={accounts}
        initialDueMonth={initialDueMonth}
        onEditTransaction={onEditTransaction}
        onBack={() => {
          setInvoicesOf(null);
          setInitialDueMonth(undefined);
          void load();
        }}
      />
    );
  }

  return (
    <section>
      <Typography variant="h2" component="h2" sx={{ mb: 2 }}>
        Faturas
      </Typography>

      {error && <Notice severity="error">{error}</Notice>}
      {loading ? (
        <Typography>Carregando…</Typography>
      ) : cards.length === 0 ? (
        <Typography color="text.secondary" data-cy="cards-empty">
          Nenhum cartão ainda.{' '}
          <Box component="a" href={ACCOUNT_APP.cards} data-cy="cards-manage" sx={{ color: 'primary.main' }}>
            Cadastre um em Minha conta
          </Box>
          .
        </Typography>
      ) : (
        <>
          <TableBox>
            <Table data-cy="cards-table" sx={{ minWidth: 720 }}>
              <TableHead>
                <TableRow>
                  <TableCell>Cartão</TableCell>
                  <TableCell align="right">Limite</TableCell>
                  <TableCell align="right">Disponível</TableCell>
                  <TableCell>Fecha/Vence</TableCell>
                  <TableCell>Conta</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {cards.map((c) => {
                  const pending = pendingChanges(c.cycles, c.closingDay, c.dueDay, todayIso());
                  const limit = limits[c.id];
                  return (
                    <TableRow key={c.id} data-cy="card-row" sx={{ opacity: c.isActive ? 1 : 0.5 }}>
                      <TableCell>
                        {c.label}
                        <Box component="span" sx={{ display: 'block', fontSize: '0.75rem', color: 'text.secondary', whiteSpace: 'nowrap' }}>
                          {c.brand ? `${c.brand} ` : ''}•••• {c.lastFourDigits}
                        </Box>
                      </TableCell>
                      <TableCell align="right">{brl(c.creditLimit)}</TableCell>
                      <TableCell
                        align="right"
                        data-cy="card-available"
                        sx={{ color: limit?.availableLimit < 0 ? 'error.main' : undefined }}
                        title={limit ? `Falta pagar ${brl(limit.outstanding)}, com parcelas futuras` : undefined}
                      >
                        {limit ? brl(limit.availableLimit) : '—'}
                      </TableCell>
                      <TableCell data-cy="card-cycle">
                        {c.closingDay}/{c.dueDay}
                        {pending.map((p) => (
                          <Box
                            component="span"
                            key={p.fromDueMonth}
                            data-cy="card-cycle-pending"
                            sx={{ display: 'block', fontSize: '0.75rem', color: 'text.secondary' }}
                          >
                            a partir de {monthLabel(p.fromDueMonth!)}: {p.closingDay}/{p.dueDay}
                          </Box>
                        ))}
                      </TableCell>
                      <TableCell>{accountName(c.accountId)}</TableCell>
                      <TableCell align="right">
                        <Button variant="outlined" color="inherit" data-cy="card-invoices" onClick={() => setInvoicesOf(c)}>
                          Faturas
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableBox>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
            Para cadastrar, editar ou desativar um cartão, ou mudar o limite e o ciclo, vá a{' '}
            <Box component="a" href={ACCOUNT_APP.cards} data-cy="cards-manage" sx={{ color: 'primary.main' }}>
              Minha conta › Cartões
            </Box>
            .
          </Typography>
        </>
      )}
    </section>
  );
}
