import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { accountsApi } from '../api/accounts';
import { budgetsApi } from '../api/budgets';
import { recurrencesApi } from '../api/recurrences';
import { transactionsApi } from '../api/transactions';
import type { HelpTab } from './helpContent';
import { ACCOUNT_APP } from '../accountApp';
import type { GuideStore } from './guideStorage';

type StepId = 'account' | 'balance' | 'card' | 'transaction' | 'recurrence' | 'budget';

interface Step {
  id: StepId;
  title: string;
  why: string;
  /** Onde o passo se faz: uma aba daqui ou uma tela de Minha conta (/conta/, MSV-4). */
  go: { tab: HelpTab } | { href: string };
  /** Pode ser pulado (nem todo mundo usa cartão, por exemplo). */
  optional?: boolean;
}

/** GUIA (ADR-0002): a ordem que faz o resto do app ter sentido. */
const STEPS: Step[] = [
  { id: 'account', title: 'Cadastre uma conta', why: 'Tudo no app pertence a uma conta: a corrente, a poupança, a da empresa.', go: { href: ACCOUNT_APP.accounts } },
  { id: 'balance', title: 'Informe o saldo de hoje', why: 'Com ele, o app mostra o saldo do dia e projeta os próximos meses.', go: { href: ACCOUNT_APP.accounts } },
  { id: 'card', title: 'Cadastre seu cartão de crédito', why: 'Com fechamento e vencimento, cada compra cai na fatura certa.', go: { href: ACCOUNT_APP.cards }, optional: true },
  { id: 'transaction', title: 'Lance seu primeiro gasto', why: 'Um gasto do dia a dia, com categoria. Ou importe o extrato do banco.', go: { tab: 'transactions' } },
  { id: 'recurrence', title: 'Cadastre o que se repete', why: 'Salário, aluguel e assinaturas entram sozinhos na Previsão.', go: { tab: 'recurrences' }, optional: true },
  { id: 'budget', title: 'Crie um orçamento', why: 'Um limite por mês para uma categoria; o app avisa antes de estourar.', go: { tab: 'budgets' }, optional: true },
];

type Done = Record<StepId, boolean>;

async function loadDone(): Promise<Done> {
  // Cada leitura falha sozinha: um serviço fora do ar não esconde os outros passos.
  const safe = <T,>(p: Promise<T[]>) => p.then((r) => r.length > 0 && r).catch(() => false as const);
  const [accounts, cards, transactions, recurrences, budgets] = await Promise.all([
    accountsApi.list().catch(() => []),
    safe(accountsApi.listCards()),
    safe(transactionsApi.list()),
    safe(recurrencesApi.list()),
    safe(budgetsApi.list()),
  ]);
  return {
    account: accounts.length > 0,
    balance: accounts.some((a) => a.openingBalance !== null),
    card: Boolean(cards),
    transaction: Boolean(transactions),
    recurrence: Boolean(recurrences),
    budget: Boolean(budgets),
  };
}

/** GUIA (ADR-0002): primeiros passos no Resumo, marcados pelo que já existe nos dados da pessoa. */
export function GettingStarted({ store, onGo, onDismiss }: { store: GuideStore; onGo: (tab: HelpTab) => void; onDismiss: () => void }) {
  const [done, setDone] = useState<Done | null>(null);
  const [skipped, setSkipped] = useState<string[]>(() => store.skippedSteps());

  useEffect(() => {
    let alive = true;
    void loadDone().then((d) => alive && setDone(d));
    return () => {
      alive = false;
    };
  }, []);

  if (!done) return null;

  const finished = (s: Step) => done[s.id] || (s.optional === true && skipped.includes(s.id));
  const count = STEPS.filter(finished).length;
  const next = STEPS.find((s) => !finished(s));

  function toggleSkip(step: StepId, value: boolean) {
    store.setSkipped(step, value);
    setSkipped(store.skippedSteps());
  }

  return (
    <Paper component="aside" aria-label="Primeiros passos" variant="outlined" data-cy="getting-started" sx={{ p: 2, mb: 3, borderColor: 'primary.main', borderLeftWidth: 4 }}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 1 }}>
        <Typography component="p" sx={{ fontWeight: 700 }}>
          {next ? 'Primeiros passos' : 'Tudo pronto!'}
        </Typography>
        <Typography variant="body2" color="text.secondary" data-cy="getting-started-progress">
          {count} de {STEPS.length}
        </Typography>
      </Stack>
      <LinearProgress variant="determinate" value={(count / STEPS.length) * 100} aria-label="Progresso dos primeiros passos" sx={{ my: 1, height: 6, borderRadius: 3 }} />
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        {next
          ? 'Siga a ordem abaixo para deixar o app pronto para o seu dia a dia. Cada tela tem um "Como usar esta tela" no topo.'
          : 'O básico está configurado. Use o Resumo para ver o mês e a Previsão para os próximos meses. O botão Ajuda, no topo, explica cada tela.'}
      </Typography>

      <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {STEPS.map((s, i) => {
          const isDone = done[s.id];
          const isSkipped = !isDone && skipped.includes(s.id);
          const isNext = s === next;
          return (
            <Box
              component="li"
              key={s.id}
              data-cy={`start-step-${s.id}`}
              data-done={isDone}
              data-skipped={isSkipped}
              sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start', py: 0.75, borderTop: i ? 1 : 0, borderColor: 'divider' }}
            >
              <Box aria-hidden sx={{ width: 24, flexShrink: 0, textAlign: 'center', fontWeight: 700, color: isDone ? 'success.main' : 'text.secondary' }}>
                {isDone ? '✓' : isSkipped ? '–' : i + 1}
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography
                  variant="body2"
                  // Feito ou pulado fica em cinza (sem opacidade, que derrubava o contraste abaixo de 4.5:1).
                  color={isDone || isSkipped ? 'text.secondary' : 'text.primary'}
                  sx={{ fontWeight: isNext ? 700 : 500, textDecoration: isDone ? 'line-through' : 'none' }}
                >
                  {s.title}
                  {s.optional && <Box component="span" sx={{ fontWeight: 400, color: 'text.secondary' }}> (opcional)</Box>}
                  <Box component="span" sx={{ position: 'absolute', left: -9999 }}>{isDone ? ' — feito' : isSkipped ? ' — pulado' : ''}</Box>
                </Typography>
                {!isDone && !isSkipped && (
                  <Typography variant="body2" color="text.secondary">
                    {s.why}
                  </Typography>
                )}
              </Box>
              {!isDone && (
                <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0 }}>
                  {s.optional && (
                    <Button size="small" color="inherit" data-cy={`start-skip-${s.id}`} onClick={() => toggleSkip(s.id, !isSkipped)}>
                      {isSkipped ? 'desfazer' : 'pular'}
                    </Button>
                  )}
                  {!isSkipped && (
                    <Button
                      size="small"
                      variant={isNext ? 'contained' : 'text'}
                      data-cy={`start-go-${s.id}`}
                      {...('href' in s.go ? { href: s.go.href } : { onClick: () => onGo((s.go as { tab: HelpTab }).tab) })}
                    >
                      Ir
                    </Button>
                  )}
                </Stack>
              )}
            </Box>
          );
        })}
      </Box>

      <Button size="small" color="inherit" data-cy="getting-started-dismiss" onClick={onDismiss} sx={{ mt: 1 }}>
        {next ? 'Ocultar primeiros passos' : 'Fechar'}
      </Button>
    </Paper>
  );
}
