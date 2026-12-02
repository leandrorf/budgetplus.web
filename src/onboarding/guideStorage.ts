// GUIA (ADR-0002): o que a pessoa já viu do guia fica no navegador (localStorage), por usuário. Trocar de navegador
// mostra o guia de novo, o que é aceitável para ajuda. Se o localStorage falhar (modo privado), o guia só não lembra.

const PREFIX = 'budgetplus.guide';

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // sem armazenamento: o guia aparece de novo na próxima vez
  }
}

export interface GuideStore {
  /** A ajuda desta tela já foi vista (ela abre sozinha só na primeira visita). */
  seenHelp(tab: string): boolean;
  markHelpSeen(tab: string): void;
  /** Os primeiros passos foram fechados. */
  startDismissed(): boolean;
  setStartDismissed(dismissed: boolean): void;
  /** Passos opcionais que a pessoa pulou. */
  skippedSteps(): string[];
  setSkipped(step: string, skipped: boolean): void;
}

export function guideStore(userKey: string): GuideStore {
  const base = `${PREFIX}.${userKey || 'anon'}`;
  const skipped = (): string[] => {
    try {
      const parsed: unknown = JSON.parse(read(`${base}.skipped`) ?? '[]');
      return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : [];
    } catch {
      return [];
    }
  };
  return {
    seenHelp: (tab) => read(`${base}.help.${tab}`) === '1',
    markHelpSeen: (tab) => write(`${base}.help.${tab}`, '1'),
    startDismissed: () => read(`${base}.start`) === 'dismissed',
    setStartDismissed: (dismissed) => write(`${base}.start`, dismissed ? 'dismissed' : null),
    skippedSteps: skipped,
    setSkipped: (step, value) => {
      const rest = skipped().filter((s) => s !== step);
      write(`${base}.skipped`, JSON.stringify(value ? [...rest, step] : rest));
    },
  };
}
