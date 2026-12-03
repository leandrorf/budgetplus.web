import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Collapse from '@mui/material/Collapse';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { HELP, type HelpTab } from './helpContent';
import type { GuideStore } from './guideStorage';
import { APP_NAME, APP_VERSION } from '../appVersion';

/**
 * GUIA (ADR-0002): "Como usar esta tela", no topo de cada aba. Abre sozinho na primeira visita da aba; depois fica
 * recolhido num link, e o botão Ajuda da barra o abre de novo.
 */
export function PageHelp({
  tab,
  store,
  forceOpen,
  onClose,
  autoOpen = true,
}: {
  tab: HelpTab;
  store: GuideStore;
  /** O botão Ajuda da barra pediu para abrir. */
  forceOpen: boolean;
  onClose: () => void;
  /** Falso quando outra ajuda (os primeiros passos) já ocupa a tela. */
  autoOpen?: boolean;
}) {
  const [open, setOpen] = useState(() => forceOpen || (autoOpen && !store.seenHelp(tab)));

  useEffect(() => {
    setOpen(forceOpen || (autoOpen && !store.seenHelp(tab)));
  }, [tab, forceOpen, autoOpen, store]);

  const help = HELP[tab];
  const id = `page-help-${tab}`;

  function close() {
    store.markHelpSeen(tab);
    setOpen(false);
    onClose();
  }

  return (
    <Box sx={{ mb: 2 }} data-cy="page-help" data-tab={tab} data-open={open}>
      {!open && (
        <Button size="small" data-cy="page-help-open" aria-expanded={false} aria-controls={id} onClick={() => setOpen(true)} sx={{ px: 0.5 }}>
          ⓘ Como usar esta tela
        </Button>
      )}
      <Collapse in={open} unmountOnExit>
        <Paper
          id={id}
          component="aside"
          aria-label="Como usar esta tela"
          variant="outlined"
          sx={{ p: 2, borderColor: 'info.main', borderLeftWidth: 4 }}
        >
          <Typography component="p" sx={{ fontWeight: 700, mb: 0.5 }}>
            Como usar esta tela
          </Typography>
          <Typography component="p" variant="body2" sx={{ mb: 1 }}>
            {help.intro}
          </Typography>
          <Box component="ol" sx={{ m: 0, pl: 2.5, typography: 'body2' }}>
            {help.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </Box>
          {help.tip && (
            <Typography component="p" variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              Dica: {help.tip}
            </Typography>
          )}
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, mt: 1.5 }}>
            <Button size="small" variant="outlined" data-cy="page-help-close" onClick={close}>
              Entendi
            </Button>
            {/* BETA-5: para o testador dizer em qual versão aconteceu o que ele relata. */}
            <Typography component="span" variant="caption" color="text.secondary" data-cy="app-version">
              {APP_NAME} versão {APP_VERSION}
            </Typography>
          </Box>
        </Paper>
      </Collapse>
    </Box>
  );
}
