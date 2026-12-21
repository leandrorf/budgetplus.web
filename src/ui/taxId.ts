/**
 * DT-1 e DT-3: CPF e CNPJ com a máscara do Brasil (`000.000.000-00`, `00.000.000/0000-00`). O CNPJ pode ter letras nas
 * 12 primeiras posições, como a Receita Federal emite desde julho de 2026; as 2 últimas, os dígitos verificadores, são
 * sempre números. Letra minúscula vira maiúscula. O campo guarda o texto como a pessoa vê; a tela manda à API o
 * documento sem a máscara (`taxIdValue`). `taxIdProblem` confere os dígitos verificadores pela mesma regra dos backends.
 */
export type TaxIdKind = 'cpf' | 'cnpj' | 'auto';

const CPF_LENGTH = 11;
const CNPJ_LENGTH = 14;
/** No CNPJ, as posições que aceitam letra; as seguintes são os dígitos verificadores. */
const CNPJ_BASE = 12;

/** O documento sem a máscara e em maiúsculas (letras e números), como a API recebe e devolve. */
export function taxIdValue(text: string): string {
  return text.toUpperCase().replace(/[^0-9A-Z]/g, '');
}

const isDigit = (c: string) => c >= '0' && c <= '9';

/** Com `auto`, é CNPJ quando tem letra ou passa de 11 caracteres. */
function isCnpj(value: string, kind: TaxIdKind): boolean {
  return kind === 'cnpj' || (kind === 'auto' && (value.length > CPF_LENGTH || /[A-Z]/.test(value)));
}

/** O que cabe em cada posição: no CPF, só números; no CNPJ, letra ou número até a 12ª e número nas 2 últimas. */
function fit(value: string, kind: TaxIdKind): { chars: string; cnpj: boolean } {
  const cnpj = isCnpj(value, kind);
  let chars = '';
  for (const c of value) {
    if (chars.length === (cnpj ? CNPJ_LENGTH : CPF_LENGTH)) break;
    if (isDigit(c) || (cnpj && chars.length < CNPJ_BASE)) chars += c;
  }
  return { chars, cnpj };
}

/** Junta os pedaços com os separadores de cada posição, só até onde já há caractere. */
function join(chars: string, sizes: number[], separators: string[]): string {
  let out = '';
  let at = 0;
  sizes.forEach((size, i) => {
    const part = chars.slice(at, at + size);
    if (!part) return;
    out += (i > 0 ? separators[i - 1] : '') + part;
    at += size;
  });
  return out;
}

/** A máscara enquanto digita. Com `auto`, até 11 números é CPF; com letra ou do 12º caractere em diante, CNPJ. */
export function maskTaxId(text: string, kind: TaxIdKind = 'auto'): string {
  const { chars, cnpj } = fit(taxIdValue(text), kind);
  return cnpj ? join(chars, [2, 3, 3, 4, 2], ['.', '.', '/', '-']) : join(chars, [3, 3, 3, 2], ['.', '.', '-']);
}

/** O documento que veio da API, para mostrar: formatado com 11 ou 14 caracteres; outro tamanho fica como está. */
export function taxIdLabel(value: string | null | undefined): string {
  if (!value) return '';
  if (value.length === CPF_LENGTH) return maskTaxId(value, 'cpf');
  if (value.length === CNPJ_LENGTH) return maskTaxId(value, 'cnpj');
  return value;
}

function cpfCheckDigit(value: string, count: number): number {
  let sum = 0;
  for (let i = 0; i < count; i++) sum += Number(value[i]) * (count + 1 - i);
  const rest = (sum * 10) % 11;
  return rest === 10 ? 0 : rest;
}

const CNPJ_WEIGHTS = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

/** Cada caractere vale o código ASCII menos 48: os números valem eles mesmos, A vale 17 e Z, 42 (regra da Receita). */
function cnpjCheckDigit(value: string, count: number): number {
  const weights = CNPJ_WEIGHTS.slice(CNPJ_WEIGHTS.length - count);
  let sum = 0;
  for (let i = 0; i < count; i++) sum += (value.charCodeAt(i) - 48) * weights[i];
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

/** Os dígitos verificadores de um documento sem a máscara (`taxIdValue`). Todos os caracteres iguais não valem. */
export function taxIdChecks(value: string): boolean {
  if (/^(.)\1*$/.test(value)) return false;
  if (/^\d{11}$/.test(value)) {
    return cpfCheckDigit(value, 9) === Number(value[9]) && cpfCheckDigit(value, 10) === Number(value[10]);
  }
  if (/^[0-9A-Z]{12}\d{2}$/.test(value)) {
    return cnpjCheckDigit(value, 12) === Number(value[12]) && cnpjCheckDigit(value, 13) === Number(value[13]);
  }
  return false;
}

/** O aviso do campo (o navegador mostra ao enviar), ou vazio: campo vazio não é problema, quem exige é o `required`. */
export function taxIdProblem(text: string, kind: TaxIdKind = 'auto'): string {
  const { chars, cnpj } = fit(taxIdValue(text), kind);
  if (!chars) return '';
  if (chars.length < (cnpj ? CNPJ_LENGTH : CPF_LENGTH)) {
    if (kind === 'cpf') return 'Complete o CPF: são 11 números.';
    if (kind === 'cnpj' || /[A-Z]/.test(chars)) return 'Complete o CNPJ: são 14 caracteres.';
    return 'Complete o documento: o CPF tem 11 números e o CNPJ, 14 caracteres.';
  }
  return taxIdChecks(chars) ? '' : `${cnpj ? 'CNPJ' : 'CPF'} com dígito verificador errado: confira o número.`;
}
