import TextField, { type TextFieldProps } from '@mui/material/TextField';
import { useEffect, useLayoutEffect, useRef, type ClipboardEvent, type ReactNode } from 'react';
import { maskMoney, maskPastedMoney, parseMoney } from './money';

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

export type MoneyFieldProps = FieldProps & {
  /** Aceita valor negativo (o saldo de uma conta pode ser negativo). */
  allowNegative?: boolean;
  /** Recusa zero e negativo: o formulário não envia e o navegador mostra o aviso, como o `min` do campo numérico. */
  positive?: boolean;
};

const count = (text: string, char: string) => text.split(char).length - 1;
const significant = (text: string) => text.replace(/[^\d,-]/g, '').length;

/** A posição no texto mascarado logo depois do n-ésimo dígito (ou vírgula, ou sinal). */
function caretAfter(masked: string, n: number): number {
  let seen = 0;
  for (let i = 0; i < masked.length && n > 0; i++) {
    if (/[\d,-]/.test(masked[i]) && ++seen === n) return i + 1;
  }
  return n > 0 ? masked.length : 0;
}

/**
 * DT-2: valor em reais com a máscara do real enquanto digita (`1.234,56`); a tela converte com `parseMoney`. O ponto
 * que a pessoa digita vira a vírgula dos centavos (há teclado de celular só com ponto): os milhares a máscara põe
 * sozinha. Colar troca o valor inteiro e aceita o número com ou sem pontuação.
 */
export function MoneyField({ allowNegative = false, positive = false, value, onChange, slotProps, ...rest }: MoneyFieldProps) {
  const input = useRef<HTMLInputElement | null>(null);
  const caret = useRef<number | null>(null);

  useEffect(() => {
    input.current?.setCustomValidity(
      positive && value !== '' && !(parseMoney(value) > 0) ? 'Informe um valor maior que zero.' : '',
    );
  }, [positive, value]);

  // Com a máscara pondo ou tirando pontos, o cursor volta para perto do dígito digitado, não para o fim.
  useLayoutEffect(() => {
    if (caret.current === null || !input.current) return;
    input.current.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [value]);

  function change(raw: string) {
    const at = input.current?.selectionStart ?? raw.length;
    let text = raw;
    if (text[at - 1] === '.' && count(text, '.') > count(value, '.') && !text.includes(',')) {
      text = `${text.slice(0, at - 1)},${text.slice(at)}`;
    }
    const masked = maskMoney(text, allowNegative);
    if (masked !== value && at < raw.length) caret.current = caretAfter(masked, significant(text.slice(0, at)));
    onChange(masked);
  }

  function paste(e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    onChange(maskPastedMoney(e.clipboardData.getData('text'), allowNegative));
  }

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
        htmlInput: { inputMode: allowNegative ? 'text' : 'decimal', onPaste: paste, ...(slotProps?.htmlInput as object) },
      }}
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
