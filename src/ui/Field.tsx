import TextField, { type TextFieldProps } from '@mui/material/TextField';
import { useEffect, useLayoutEffect, useRef, type ClipboardEvent, type KeyboardEvent, type ReactNode } from 'react';
import { maskMoney, maskPastedMoney, parseMoney } from './money';
import { maskTaxId, taxIdProblem, taxIdValue, type TaxIdKind } from './taxId';

/**
 * MUI-2 (ADR-0014, decisões 2 a 4): campos do projeto. O `dataCy` vai no próprio `<input>`/`<select>`,
 * onde os testes digitam e escolhem; selects, datas e meses continuam nativos.
 */
export type FieldProps = Omit<TextFieldProps, 'onChange' | 'value'> & {
  value: string;
  onChange: (value: string) => void;
  dataCy?: string;
};

export function Field({ dataCy, onChange, slotProps, ...rest }: FieldProps) {
  return (
    <TextField
      {...rest}
      onChange={(e) => onChange(e.target.value)}
      slotProps={{
        ...slotProps,
        htmlInput: { ...(slotProps?.htmlInput as object), 'data-cy': dataCy },
      }}
    />
  );
}

type MaskOptions = {
  /** O texto que o campo mostra agora. */
  shown: string;
  /** Os caracteres que contam (dígitos, e no dinheiro a vírgula e o sinal); o resto é pontuação da máscara. */
  significant: RegExp;
  /** Ajuste do que a pessoa digitou antes da máscara (no dinheiro, o ponto que vira vírgula). */
  prepare?: (raw: string, at: number) => string;
  mask: (text: string) => string;
  /** Colar troca o valor inteiro. */
  maskPasted: (text: string) => string;
  onChange: (value: string) => void;
};

/** A posição no texto mascarado logo depois do n-ésimo caractere que conta. */
function caretAfter(masked: string, n: number, significant: RegExp): number {
  let seen = 0;
  for (let i = 0; i < masked.length && n > 0; i++) {
    if (significant.test(masked[i]) && ++seen === n) return i + 1;
  }
  return n > 0 ? masked.length : 0;
}

/**
 * O que os campos com máscara têm em comum. O cursor volta para perto do caractere digitado, e não para o fim, quando a
 * máscara põe ou tira pontuação. Apagar só a pontuação apaga o caractere antes dela (ou depois, com Delete), senão a
 * máscara a poria de volta e nada mudaria. Colar troca o valor inteiro.
 */
function useMask({ shown, significant, prepare, mask, maskPasted, onChange }: MaskOptions) {
  const input = useRef<HTMLInputElement | null>(null);
  const caret = useRef<number | null>(null);
  const forward = useRef(false);
  const count = (text: string) => [...text].filter((c) => significant.test(c)).length;

  useLayoutEffect(() => {
    if (caret.current === null || !input.current) return;
    input.current.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [shown]);

  function change(raw: string) {
    let at = input.current?.selectionStart ?? raw.length;
    let text = prepare ? prepare(raw, at) : raw;
    if (text.length < shown.length && count(text) === count(shown)) {
      const chars = [...text];
      const i = forward.current
        ? chars.findIndex((c, k) => k >= at && significant.test(c))
        : chars.reduce((last, c, k) => (k < at && significant.test(c) ? k : last), -1);
      if (i >= 0) {
        text = text.slice(0, i) + text.slice(i + 1);
        if (!forward.current) at = i;
      }
    }
    const masked = mask(text);
    if (masked !== shown && at < text.length) caret.current = caretAfter(masked, count(text.slice(0, at)), significant);
    onChange(masked);
  }

  const htmlInput = {
    onPaste: (e: ClipboardEvent<HTMLInputElement>) => {
      e.preventDefault();
      onChange(maskPasted(e.clipboardData.getData('text')));
    },
    onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
      forward.current = e.key === 'Delete';
    },
  };
  return { input, change, htmlInput };
}

export type MoneyFieldProps = FieldProps & {
  /** Aceita valor negativo (o saldo de uma conta pode ser negativo). */
  allowNegative?: boolean;
  /** Recusa zero e negativo: o formulário não envia e o navegador mostra o aviso, como o `min` do campo numérico. */
  positive?: boolean;
};

const count = (text: string, char: string) => text.split(char).length - 1;

/**
 * DT-2: valor em reais com a máscara do real enquanto digita (`1.234,56`); a tela converte com `parseMoney`. O ponto
 * que a pessoa digita vira a vírgula dos centavos (há teclado de celular só com ponto): os milhares a máscara põe
 * sozinha. Colar aceita o número com ou sem pontuação.
 */
export function MoneyField({ allowNegative = false, positive = false, value, onChange, slotProps, ...rest }: MoneyFieldProps) {
  const { input, change, htmlInput } = useMask({
    shown: value,
    significant: /[\d,-]/,
    prepare: (raw, at) =>
      raw[at - 1] === '.' && count(raw, '.') > count(value, '.') && !raw.includes(',')
        ? `${raw.slice(0, at - 1)},${raw.slice(at)}`
        : raw,
    mask: (text) => maskMoney(text, allowNegative),
    maskPasted: (text) => maskPastedMoney(text, allowNegative),
    onChange,
  });

  useEffect(() => {
    input.current?.setCustomValidity(
      positive && value !== '' && !(parseMoney(value) > 0) ? 'Informe um valor maior que zero.' : '',
    );
  }, [input, positive, value]);

  return (
    <Field
      placeholder="0,00"
      {...rest}
      value={value}
      onChange={change}
      inputRef={input}
      slotProps={{
        ...slotProps,
        // O teclado decimal do celular não tem o sinal de menos: com negativo, fica o teclado comum.
        htmlInput: { inputMode: allowNegative ? 'text' : 'decimal', ...htmlInput, ...(slotProps?.htmlInput as object) },
      }}
    />
  );
}

export type TaxIdFieldProps = FieldProps & {
  /** `cpf` ou `cnpj` fixam a máscara; `auto` segue o que foi digitado (até 11 números, CPF; com letra, CNPJ). */
  kind?: TaxIdKind;
  /**
   * O documento já gravado (sem máscara): vale como está, mesmo com o dígito verificador errado, porque os backends só
   * conferem o documento novo ou trocado (DT-3). Só para quem pode editar o documento gravado.
   */
  saved?: string | null;
};

/**
 * DT-1 e DT-3: CPF ou CNPJ com a máscara enquanto digita (`000.000.000-00`, `00.000.000/0000-00`); o CNPJ aceita
 * letras nas 12 primeiras posições, em maiúsculas. Mostra o valor sempre mascarado, venha ele da pessoa ou da API (sem
 * máscara); a tela manda à API `taxIdValue(valor)`. Incompleto ou com o dígito verificador errado, o formulário não
 * envia e o navegador mostra o aviso, como o `required`.
 */
export function TaxIdField({ kind = 'auto', saved, value, onChange, slotProps, ...rest }: TaxIdFieldProps) {
  const shown = maskTaxId(value, kind);
  const { input, change, htmlInput } = useMask({
    shown,
    significant: /[0-9A-Za-z]/,
    mask: (text) => maskTaxId(text, kind),
    maskPasted: (text) => maskTaxId(text, kind),
    onChange,
  });

  useEffect(() => {
    input.current?.setCustomValidity(saved && taxIdValue(shown) === saved ? '' : taxIdProblem(shown, kind));
  }, [input, kind, saved, shown]);

  // O CPF só tem números: teclado numérico. O CNPJ pode ter letras: o teclado comum, já em maiúsculas no celular.
  const keyboard =
    kind === 'cpf'
      ? ({ inputMode: 'numeric' } as const)
      : ({ inputMode: 'text', autoCapitalize: 'characters', spellCheck: false } as const);
  return (
    <Field
      {...rest}
      value={shown}
      onChange={change}
      inputRef={input}
      slotProps={{ ...slotProps, htmlInput: { ...keyboard, ...htmlInput, ...(slotProps?.htmlInput as object) } }}
    />
  );
}

/** O navegador desenha o formato dentro do campo: o rótulo fica sempre encolhido. */
function NativeDateLike({ type, slotProps, ...rest }: FieldProps & { type: 'date' | 'month' }) {
  return (
    <Field {...rest} type={type} slotProps={{ ...slotProps, inputLabel: { shrink: true, ...(slotProps?.inputLabel as object) } }} />
  );
}

export function DateField(props: FieldProps) {
  return <NativeDateLike {...props} type="date" />;
}

export function MonthField(props: FieldProps) {
  return <NativeDateLike {...props} type="month" />;
}

export type SelectOption = { value: string; label: ReactNode; disabled?: boolean };

/** Select nativo do MUI: continua um `<select>` (os testes usam `.select()`). */
export function SelectField({ options, slotProps, children, ...rest }: FieldProps & { options?: SelectOption[] }) {
  return (
    <Field
      {...rest}
      select
      slotProps={{
        ...slotProps,
        select: { native: true, ...(slotProps?.select as object) },
        inputLabel: { shrink: true, ...(slotProps?.inputLabel as object) },
      }}
    >
      {options?.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
      {children}
    </Field>
  );
}
