import { Suspense, lazy, useEffect, useMemo, useState, type ReactNode } from 'react';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import { Notice } from './ui';
import { ThemeToggle } from './ui/ThemeToggle';
import {
  accountSecurityUrl,
  beginLogin,
  completeLogin,
  forgetTokens,
  getUserInfo,
  isAuthenticated,
  logout,
  type UserInfo,
} from './auth/oauth';
import {
  ACCOUNT_DELETED_PATH,
  RECENT_LOGIN_REQUIRED,
  cancelAccountDeletion,
  continueAtProvider,
  eraseAppData,
  isAccountDeletionPending,
  startAccountDeletion,
} from './auth/accountDeletion';
import { ApiError } from './api/client';
import { RemindersBell } from './views/RemindersBell';
import { remindersApi, type Reminder } from './api/reminders';
import { GettingStarted } from './onboarding/GettingStarted';
import { guideStore } from './onboarding/guideStorage';
import { PageHelp } from './onboarding/PageHelp';
import { APP_NAME, APP_VERSION } from './appVersion';
import { ACCOUNT_APP } from './accountApp';
import { pathOf, sectionFromPath, type Section } from './routes';

/** NTF-8: token do link de confirmação do e-mail, guardado até o login terminar. */
const PENDING_EMAIL_TOKEN = 'expense.pendingEmailToken';
/** DT-6: a seção que estava aberta quando o login começou, para a volta do provedor abrir a mesma. */
const RETURN_PATH = 'expense.returnPath';
import type { Transaction } from './api/types';
import { SummaryView } from './views/SummaryView';

// Cada tela vem num arquivo proprio, baixado na primeira vez que abre: o JavaScript inicial fica so com o login, a
// barra e o Resumo (a tela de entrada).
const DeleteAccountView = lazy(() => import('./views/DeleteAccountView').then((m) => ({ default: m.DeleteAccountView })));
const AccountingExportView = lazy(() => import('./views/AccountingExportView').then((m) => ({ default: m.AccountingExportView })));
const BudgetsView = lazy(() => import('./views/BudgetsView').then((m) => ({ default: m.BudgetsView })));
const CategoriesView = lazy(() => import('./views/CategoriesView').then((m) => ({ default: m.CategoriesView })));
const CardInvoicesView = lazy(() => import('./views/CardInvoicesView').then((m) => ({ default: m.CardInvoicesView })));
const ForecastView = lazy(() => import('./views/ForecastView').then((m) => ({ default: m.ForecastView })));
const GoalsView = lazy(() => import('./views/GoalsView').then((m) => ({ default: m.GoalsView })));
const ImportView = lazy(() => import('./views/ImportView').then((m) => ({ default: m.ImportView })));
const RecurrencesView = lazy(() => import('./views/RecurrencesView').then((m) => ({ default: m.RecurrencesView })));
const TaxView = lazy(() => import('./views/TaxView').then((m) => ({ default: m.TaxView })));
const TransactionsView = lazy(() => import('./views/TransactionsView').then((m) => ({ default: m.TransactionsView })));

/** BETA-6: `erasing` e `erase-failed` no meio da exclusao da conta; `deleted` na volta do provedor. */
type Status = 'loading' | 'anonymous' | 'authenticated' | 'error' | 'erasing' | 'erase-failed' | 'deleted';
/** DT-6: cada seção tem um endereço (`src/routes.ts`). */
type Tab = Section;

/**
 * Abas na ordem da barra; o `data-cy` de cada uma é `tab-<valor>`. Contas e Cartões são links para Minha conta
 * (MSV-4: o cadastro fica no lrf.budgetplus.account.web, em /conta/, que usa os mesmos `data-cy` nas suas abas).
 */
const TABS: ({ value: Tab; label: string; href?: undefined } | { value: 'accounts' | 'cards'; label: string; href: string })[] = [
  { value: 'summary', label: 'Resumo' },
  { value: 'forecast', label: 'Previsão' },
  { value: 'transactions', label: 'Lançamentos' },
  { value: 'recurrences', label: 'Recorrências' },
  { value: 'import', label: 'Importar' },
  { value: 'categories', label: 'Categorias' },
  { value: 'budgets', label: 'Orçamentos' },
  { value: 'goals', label: 'Metas' },
  { value: 'invoices', label: 'Faturas' },
  { value: 'accounts', label: 'Contas', href: ACCOUNT_APP.accounts },
  { value: 'cards', label: 'Cartões', href: ACCOUNT_APP.cards },
  { value: 'accounting', label: 'Contador' },
  { value: 'tax', label: 'Imposto de renda' },
];

/** Tela central (carregando, login): cartão no meio da página. */
function Centered({ children }: { children: ReactNode }) {
  return (
    <Box component="main" sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2 }}>
      <Paper elevation={8} sx={{ width: '100%', maxWidth: 420, p: 4, borderRadius: 4 }}>
        {children}
      </Paper>
    </Box>
  );
}

export function App() {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<UserInfo | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  // BETA-6: o login nao era recente o bastante para os servicos (tentar de novo pede o login outra vez).
  const [needsLogin, setNeedsLogin] = useState(false);
  // DT-6: a seção vem do endereço; um endereço que não é de nenhuma abre o Resumo.
  const [tab, setTab] = useState<Tab>(() => sectionFromPath(window.location.pathname) ?? 'summary');
  // REC-10: lançamento escolhido em "repetir todo mês", que abre a aba Recorrências preenchida.
  const [repeatFrom, setRepeatFrom] = useState<Transaction | null>(null);
  // NTF-3: fatura que um aviso pediu para abrir na aba Faturas.
  const [invoiceTarget, setInvoiceTarget] = useState<{ cardId: string; dueMonth: string } | null>(null);
  // RCN-6: lançamento que a conferência da fatura mandou editar.
  const [editTarget, setEditTarget] = useState<string | null>(null);
  // NTF-8: resultado da confirmação do e-mail dos avisos (link do e-mail).
  const [emailConfirmation, setEmailConfirmation] = useState<{ ok: boolean; text: string } | null>(null);

  // RJT-9: regra cujo reajuste pendente o aviso abriu.
  const [adjustTarget, setAdjustTarget] = useState<string | null>(null);

  // GUIA (ADR-0002): o que o usuário já viu do guia fica no navegador, por usuário.
  const store = useMemo(() => guideStore(user?.sub ?? ''), [user?.sub]);
  const [helpRequested, setHelpRequested] = useState(false);
  const [showStart, setShowStart] = useState(false);
  useEffect(() => setShowStart(!store.startDismissed()), [store]);

  function changeTab(value: Tab) {
    setHelpRequested(false);
    // DT-6: trocar de seção muda o endereço e entra no histórico do navegador.
    if (window.location.pathname !== pathOf(value)) window.history.pushState({}, '', pathOf(value));
    setTab(value);
  }

  /** O login volta para a seção de onde saiu (DT-6). */
  function login() {
    if (sectionFromPath(window.location.pathname)) sessionStorage.setItem(RETURN_PATH, window.location.pathname);
    void beginLogin();
  }

  /** O botão Ajuda: abre a ajuda da tela; no Resumo, traz de volta os primeiros passos. */
  function askHelp() {
    if (tab === 'summary') {
      store.setStartDismissed(false);
      setShowStart(true);
    }
    setHelpRequested(true);
  }

  /** NTF-3 (ADR-0009, decisão 7): cada aviso leva aonde se resolve. */
  function openReminder(r: Reminder) {
    if ((r.kind === 'InvoiceDue' || r.kind === 'InvoiceOverdue') && r.cardId && r.dueMonth) {
      setInvoiceTarget({ cardId: r.cardId, dueMonth: r.dueMonth });
      changeTab('invoices');
    } else if (r.kind === 'Budget') {
      changeTab('budgets');
    } else if (r.kind === 'MonthlyGoal' || r.kind === 'SavingsObjective') {
      // MET-9: meta do mês fora ou objetivo atrasado abrem a aba Metas.
      changeTab('goals');
    } else if (r.kind === 'RecurrenceAdjustment' && r.recurrenceId) {
      // RJT-9: abre os valores da regra, onde o reajuste e confirmado.
      setAdjustTarget(r.recurrenceId);
      changeTab('recurrences');
    } else {
      changeTab('recurrences');
    }
  }

  useEffect(() => {
    void bootstrap();
    // DT-6: voltar e avançar do navegador trocam de seção.
    const onPop = () => {
      setHelpRequested(false);
      setTab(sectionFromPath(window.location.pathname) ?? 'summary');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function bootstrap() {
    try {
      // BETA-6: o provedor volta para ca depois de excluir a conta; os tokens ja nao valem.
      if (window.location.pathname === ACCOUNT_DELETED_PATH) {
        forgetTokens();
        cancelAccountDeletion();
        setStatus('deleted');
        return;
      }

      // NTF-8: o link do e-mail abre /confirm-email?token=...; o token espera o login, se preciso.
      if (window.location.pathname === '/confirm-email') {
        const token = new URLSearchParams(window.location.search).get('token');
        if (token) sessionStorage.setItem(PENDING_EMAIL_TOKEN, token);
        window.history.replaceState({}, '', '/');
      }

      if (window.location.pathname === '/callback') {
        // DT-6: de volta à seção de onde o login saiu; sem ela, o Resumo. Lida antes do await: no StrictMode o
        // bootstrap roda duas vezes, e a segunda não pode achar a chave já apagada.
        const back = sessionStorage.getItem(RETURN_PATH);
        await completeLogin();
        sessionStorage.removeItem(RETURN_PATH);
        const target = (back && sectionFromPath(back)) || 'summary';
        window.history.replaceState({}, '', pathOf(target));
        setTab(target);
      } else {
        // DT-6: o endereço fica o da seção que a tela mostra: sem a barra no fim e, se não for de nenhuma, o do Resumo.
        const shown = pathOf(sectionFromPath(window.location.pathname) ?? 'summary');
        if (window.location.pathname !== shown) window.history.replaceState({}, '', shown);
      }

      if (isAuthenticated() && isAccountDeletionPending()) {
        // BETA-6: a pessoa acabou de entrar de novo para confirmar a exclusao.
        await eraseAndContinue();
        return;
      }

      if (isAuthenticated()) {
        setUser(await getUserInfo());
        setStatus('authenticated');
        void confirmPendingEmail();
      } else {
        setStatus('anonymous');
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro inesperado.');
      setStatus('error');
    }
  }

  /** BETA-6: apaga os dados nos servicos e segue para a pagina de exclusao do login, no provedor. */
  async function eraseAndContinue() {
    setStatus('erasing');
    setMessage(null);
    setNeedsLogin(false);
    try {
      await eraseAppData();
      continueAtProvider();
    } catch (err) {
      setNeedsLogin(err instanceof ApiError && err.code === RECENT_LOGIN_REQUIRED);
      setMessage(err instanceof Error ? err.message : 'Erro inesperado.');
      setStatus('erase-failed');
    }
  }

  async function confirmPendingEmail() {
    const token = sessionStorage.getItem(PENDING_EMAIL_TOKEN);
    if (!token) return;
    sessionStorage.removeItem(PENDING_EMAIL_TOKEN);
    try {
      const confirmed = await remindersApi.confirmEmail(token);
      setEmailConfirmation({ ok: true, text: `E-mail ${confirmed.email} confirmado: o resumo diário dos avisos vai para ele.` });
    } catch (err) {
      setEmailConfirmation({ ok: false, text: err instanceof Error ? err.message : 'Não foi possível confirmar o e-mail.' });
    }
  }

  if (status === 'loading') {
    return (
      <Centered>
        <Typography>Carregando…</Typography>
      </Centered>
    );
  }

  if (status === 'erasing') {
    return (
      <Centered>
        <Typography data-cy="account-erasing">Excluindo seus dados do {APP_NAME}…</Typography>
      </Centered>
    );
  }

  if (status === 'erase-failed') {
    return (
      <Centered>
        <Typography variant="h1" component="h1" sx={{ mb: 2 }}>
          Excluir minha conta
        </Typography>
        <Notice severity="error" dataCy="account-erase-error">
          {needsLogin
            ? 'O login ficou velho antes de terminar. Entre de novo para continuar a exclusão.'
            : `A exclusão parou no meio: ${message ?? 'erro inesperado'}. Tentar de novo continua de onde parou.`}
        </Notice>
        <Stack spacing={1} sx={{ mt: 2 }}>
          <Button
            data-cy="account-erase-retry"
            variant="contained"
            color="error"
            onClick={() => void (needsLogin ? startAccountDeletion() : eraseAndContinue())}
          >
            Tentar de novo
          </Button>
          <Button
            data-cy="account-erase-cancel"
            color="inherit"
            onClick={() => {
              cancelAccountDeletion();
              window.location.assign('/');
            }}
          >
            Voltar ao app
          </Button>
        </Stack>
      </Centered>
    );
  }

  if (status === 'deleted') {
    return (
      <Centered>
        <Typography variant="h1" component="h1" data-cy="account-deleted">
          Conta excluída
        </Typography>
        <Typography sx={{ mt: 1.5, mb: 3 }}>
          Seus dados e o seu login no {APP_NAME} foram apagados. Um e-mail confirma a exclusão. Obrigado por usar o{' '}
          {APP_NAME}.
        </Typography>
        <Button data-cy="account-deleted-home" variant="outlined" fullWidth onClick={() => window.location.assign('/')}>
          Ir para o início
        </Button>
      </Centered>
    );
  }

  if (status !== 'authenticated') {
    return (
      <Centered>
        <Typography variant="h1" component="h1">
          {APP_NAME}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>
          Controle de gastos pessoal e empresarial
        </Typography>
        {message && (
          <Notice severity="error" dataCy="login-error">
            {message}
          </Notice>
        )}
        <Button data-cy="login" variant="contained" size="large" fullWidth onClick={login}>
          Entrar com OAuth2 (PKCE)
        </Button>
      </Centered>
    );
  }

  return (
    <Box sx={{ minHeight: '100vh' }}>
      <AppBar position="sticky" color="inherit" elevation={0} sx={{ bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}>
        <Toolbar variant="dense" sx={{ gap: 2, flexWrap: { xs: 'wrap', md: 'nowrap' }, py: { xs: 0.5, md: 0 } }}>
          <Typography
            component="strong"
            data-cy="app-name"
            title={`${APP_NAME} ${APP_VERSION}`}
            sx={{ fontWeight: 700, whiteSpace: 'nowrap', order: 0 }}
          >
            {APP_NAME}
          </Typography>
          <Tabs
            component="nav"
            value={TABS.some((t) => t.value === tab) ? tab : false}
            // Contas e Cartões são links: o navegador segue o href, sem trocar de aba aqui.
            onChange={(_, value: string) => TABS.some((t) => t.value === value && !t.href) && changeTab(value as Tab)}
            variant="scrollable"
            scrollButtons="auto"
            allowScrollButtonsMobile
            aria-label="Telas"
            sx={{ flex: { xs: '1 1 100%', md: '1 1 0%' }, minWidth: 0, order: { xs: 2, md: 1 } }}
          >
            {TABS.map((t) =>
              t.href ? (
                <Tab key={t.value} value={t.value} label={t.label} data-cy={`tab-${t.value}`} component="a" href={t.href} />
              ) : (
                <Tab key={t.value} value={t.value} label={t.label} data-cy={`tab-${t.value}`} />
              ),
            )}
          </Tabs>
          <Stack
            direction="row"
            spacing={1.5}
            sx={{ alignItems: 'center', ml: 'auto', order: { xs: 1, md: 2 }, fontSize: '0.8rem', color: 'text.secondary', whiteSpace: 'nowrap' }}
          >
            <Button data-cy="help" color="inherit" onClick={askHelp} title="Como usar esta tela e os primeiros passos">
              Ajuda
            </Button>
            <ThemeToggle />
            <RemindersBell refreshKey={tab} onOpen={openReminder} />
            <Box component="span" data-cy="session-active" title={user?.sub ?? ''} sx={{ display: { xs: 'none', sm: 'inline' } }}>
              {user?.scope?.includes('expenses.write') ? '✎ ' : ''}sessão ativa
            </Box>
            <Button data-cy="profile" color="inherit" href={ACCOUNT_APP.profile} title="Nome completo, CPF e moeda padrão, em Minha conta">
              Perfil
            </Button>
            <Button
              data-cy="account-security"
              color="inherit"
              href={accountSecurityUrl()}
              target="_blank"
              rel="noopener noreferrer"
              title="Verificação em duas etapas e outros ajustes da conta, no provedor de login"
            >
              Segurança
            </Button>
            <Button
              data-cy="account-delete"
              color="inherit"
              onClick={() => changeTab('delete-account')}
              title="Apagar os seus dados e o seu login"
            >
              Excluir conta
            </Button>
            <Button data-cy="logout" variant="outlined" color="inherit" onClick={() => void logout()}>
              Sair
            </Button>
          </Stack>
        </Toolbar>
      </AppBar>

      <Box component="main" sx={{ maxWidth: 980, mx: 'auto', px: { xs: 2, sm: 2.5 }, py: 3 }}>
        {emailConfirmation && (
          <Notice
            severity={emailConfirmation.ok ? 'success' : 'warning'}
            dataCy="email-confirmation"
            data-ok={emailConfirmation.ok}
            onClose={() => setEmailConfirmation(null)}
            slotProps={{ closeButton: { title: 'fechar' } }}
          >
            {emailConfirmation.text}
          </Notice>
        )}
        {tab === 'summary' && showStart && (
          <GettingStarted
            store={store}
            onGo={(t) => changeTab(t)}
            onDismiss={() => {
              store.setStartDismissed(true);
              setShowStart(false);
            }}
          />
        )}
        {tab !== 'delete-account' && (
          <PageHelp
            key={tab}
            tab={tab}
            store={store}
            forceOpen={helpRequested}
            onClose={() => setHelpRequested(false)}
            autoOpen={!(tab === 'summary' && showStart)}
          />
        )}
        <Suspense fallback={<Typography data-cy="view-loading" color="text.secondary">Carregando…</Typography>}>
          {tab === 'summary' && <SummaryView onOpenGoals={() => changeTab('goals')} />}
          {tab === 'forecast' && <ForecastView />}
          {tab === 'transactions' && (
            <TransactionsView
              onRepeat={(t) => {
                setRepeatFrom(t);
                changeTab('recurrences');
              }}
              editId={editTarget}
              onEditOpened={() => setEditTarget(null)}
            />
          )}
          {tab === 'recurrences' && (
            <RecurrencesView
              template={repeatFrom}
              onTemplateUsed={() => setRepeatFrom(null)}
              focusValuesOf={adjustTarget}
              onFocusUsed={() => setAdjustTarget(null)}
            />
          )}
          {tab === 'import' && <ImportView onShowTransactions={() => changeTab('transactions')} />}
          {tab === 'categories' && <CategoriesView />}
          {tab === 'budgets' && <BudgetsView />}
          {tab === 'goals' && <GoalsView />}
          {tab === 'invoices' && (
            <CardInvoicesView
              openInvoice={invoiceTarget}
              onInvoiceOpened={() => setInvoiceTarget(null)}
              onEditTransaction={(id) => {
                setEditTarget(id);
                changeTab('transactions');
              }}
            />
          )}
          {tab === 'accounting' && <AccountingExportView />}
          {tab === 'tax' && <TaxView />}
          {tab === 'delete-account' && (
            <DeleteAccountView onExport={(t) => changeTab(t)} onCancel={() => changeTab('summary')} />
          )}
        </Suspense>
      </Box>
    </Box>
  );
}
