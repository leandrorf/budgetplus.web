import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Notice, Section } from '../ui';
import { startAccountDeletion } from '../auth/accountDeletion';

/**
 * BETA-6.7 (ADR-0031 do lrf.budgetplus.api): o que some, que e na hora e sem volta, quanto tempo os backups guardam, as
 * exportacoes antes de sair e o pedido de entrar de novo para confirmar.
 */
export function DeleteAccountView({
  onExport,
  onCancel,
}: {
  onExport: (tab: 'accounting' | 'tax') => void;
  onCancel: () => void;
}) {
  const [understood, setUnderstood] = useState(false);
  const [starting, setStarting] = useState(false);

  return (
    <Section title="Excluir minha conta" dataCy="delete-account">
      <Stack spacing={1.5}>
        <Typography>
          A exclusão apaga <strong>tudo o que você guardou no BudgetPlus</strong>: contas, cartões e ciclos, lançamentos,
          transferências, importações, regras, recorrências, categorias, orçamentos, metas, objetivos, avisos e o mapa do
          imposto de renda. Depois, apaga o seu <strong>login</strong>: senha, passkeys, verificação em duas etapas e as
          sessões abertas.
        </Typography>
        <Notice severity="warning" dataCy="delete-account-warning">
          É na hora e não tem volta: ninguém consegue recuperar os dados depois. As cópias de segurança do servidor ainda
          guardam os dados por até 5 semanas, até serem descartadas; se uma delas precisar ser restaurada, a sua exclusão
          é refeita.
        </Notice>
        <Box>
          <Typography variant="body2" sx={{ mb: 1 }}>
            Quer guardar alguma coisa antes? Baixe as exportações:
          </Typography>
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
            <Button data-cy="delete-account-export-accounting" variant="outlined" onClick={() => onExport('accounting')}>
              Exportação para o contador
            </Button>
            <Button data-cy="delete-account-export-tax" variant="outlined" onClick={() => onExport('tax')}>
              Relatório do imposto de renda
            </Button>
          </Stack>
        </Box>
        <Typography variant="body2" color="text.secondary">
          Para confirmar que é você, o BudgetPlus pede para entrar de novo (senha ou passkey). Na volta, ele apaga os
          dados e leva você à página do login, onde a conta é excluída. Um e-mail confirma a exclusão.
        </Typography>
        <FormControlLabel
          control={
            <Checkbox data-cy="delete-account-understood" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} />
          }
          label="Entendo que a exclusão é imediata e não tem volta."
        />
        <Stack direction="row" spacing={1}>
          <Button
            data-cy="delete-account-start"
            variant="contained"
            color="error"
            disabled={!understood || starting}
            onClick={() => {
              setStarting(true);
              void startAccountDeletion();
            }}
          >
            Entrar de novo e excluir
          </Button>
          <Button data-cy="delete-account-cancel" color="inherit" onClick={onCancel}>
            Voltar sem excluir
          </Button>
        </Stack>
      </Stack>
    </Section>
  );
}
