/**
 * DT-1: CPF e CNPJ com a máscara do Brasil (`000.000.000-00`, `00.000.000/0000-00`). O campo guarda o texto como a
 * pessoa vê; a tela manda à API só os dígitos (`taxIdDigits`). Só números: o CNPJ com letras (Receita Federal, desde
 * julho de 2026) é um item à parte no backlog, porque o backend também só aceita dígitos.
 */
export type TaxIdKind = 'cpf' | 'cnpj' | 'auto';

const CPF_LENGTH = 11;
const CNPJ_LENGTH = 14;

export function taxIdDigits(text: string): string {
  return text.replace(/\D/g, '');
}

/** Junta os pedaços com os separadores de cada posição, só até onde já há dígito. */
function join(digits: string, sizes: number[], separators: string[]): string {
  let out = '';
  let at = 0;
  sizes.forEach((size, i) => {
    const part = digits.slice(at, at + size);
    if (!part) return;
    out += (i > 0 ? separators[i - 1] : '') + part;
    at += size;
  });
  return out;
}

/** A máscara enquanto digita. Com `auto`, até 11 dígitos é CPF; do 12º em diante, CNPJ. */
export function maskTaxId(text: string, kind: TaxIdKind = 'auto'): string {
  const digits = taxIdDigits(text).slice(0, kind === 'cpf' ? CPF_LENGTH : CNPJ_LENGTH);
  const cnpj = kind === 'cnpj' || (kind === 'auto' && digits.length > CPF_LENGTH);
  return cnpj ? join(digits, [2, 3, 3, 4, 2], ['.', '.', '/', '-']) : join(digits, [3, 3, 3, 2], ['.', '.', '-']);
}

/** O documento que veio da API, para mostrar: formatado com 11 ou 14 dígitos; outro tamanho fica como está. */
export function taxIdLabel(digits: string | null | undefined): string {
  if (!digits) return '';
  if (digits.length === CPF_LENGTH) return maskTaxId(digits, 'cpf');
  if (digits.length === CNPJ_LENGTH) return maskTaxId(digits, 'cnpj');
  return digits;
}
