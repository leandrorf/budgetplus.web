/**
 * DT-2: máscara do real nos campos de valor. O campo guarda o texto como a pessoa vê (`1.234,56`: ponto nos
 * milhares, vírgula nos centavos, no máximo 2 casas); a tela converte com `parseMoney` antes de mandar à API, que
 * continua recebendo o número (`1234.56`).
 */

/** Até 9.999.999.999.999,99: com mais dígitos, o número do JavaScript já não guarda os centavos exatos. */
const MAX_INTEGER_DIGITS = 13;

function compose(negative: boolean, integer: string, decimals: string | null): string {
  let digits = integer.replace(/^0+(?=\d)/, '').slice(0, MAX_INTEGER_DIGITS);
  if (decimals !== null && digits === '') digits = '0';
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negative ? '-' : ''}${grouped}${decimals === null ? '' : `,${decimals.slice(0, 2)}`}`;
}

/**
 * O texto do campo enquanto a pessoa digita: o ponto é sempre o dos milhares (a máscara o põe sozinha) e a primeira
 * vírgula separa os centavos. Mantém os estados do meio (`-`, `12,`), para a pessoa continuar digitando.
 */
export function maskMoney(text: string, allowNegative = false): string {
  const negative = allowNegative && text.includes('-');
  const kept = text.replace(/[^\d,]/g, '');
  const comma = kept.indexOf(',');
  if (comma < 0) return compose(negative, kept, null);
  return compose(negative, kept.slice(0, comma), kept.slice(comma + 1).replace(/,/g, ''));
}

/**
 * Um valor colado, com ou sem pontuação, no formato do Brasil ou no da API (`1.234,56`, `1234,56`, `1234.56`,
 * `1,234.56`, `R$ 1.234,56`). Com os dois separadores, o último é o dos centavos; com um só, ele separa os centavos
 * quando vem seguido de 1 ou 2 dígitos no fim, e os milhares nos outros casos (`1.234`, `1.234.567`).
 */
export function maskPastedMoney(text: string, allowNegative = false): string {
  const negative = allowNegative && text.includes('-');
  const kept = text.replace(/[^\d,.]/g, '');
  const last = Math.max(kept.lastIndexOf(','), kept.lastIndexOf('.'));
  if (last < 0) return compose(negative, kept, null);

  const separators = kept.replace(/\d/g, '');
  const both = separators.includes(',') && separators.includes('.');
  const decimals = kept.slice(last + 1);
  const isDecimal = both || (separators.length === 1 && /^\d{1,2}$/.test(decimals));
  if (!isDecimal) return compose(negative, kept.replace(/[,.]/g, ''), null);
  return compose(negative, kept.slice(0, last).replace(/[,.]/g, ''), decimals.replace(/[,.]/g, ''));
}

/** O texto do campo para um valor que veio da API (`1234.5` → `1.234,50`). */
export function formatMoney(value: number): string {
  const [integer, decimals] = Math.abs(value).toFixed(2).split('.');
  return compose(value < 0, integer, decimals);
}

/** O número do texto do campo (`-1.234,5` → `-1234.5`); `NaN` sem nenhum dígito. */
export function parseMoney(text: string): number {
  const clean = text.replace(/[^\d,]/g, '').replace(',', '.');
  if (!/\d/.test(clean)) return Number.NaN;
  const value = Number(clean);
  return text.includes('-') ? -value : value;
}
