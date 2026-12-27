'use client';

import { startTransition, useActionState, useCallback, useEffect, useState } from 'react';
import { saveDefaultsAction, type SettingsState } from '@/app/painel/(protegido)/configuracoes/actions';
import { CATEGORIES, type Category } from '@/lib/catalog';
import { DEFAULT_FIELDS, parseDefaultsForm, type DefaultsField, type DefaultsFieldErrors, type DefaultsKey } from '@/lib/settings/form';
import type { CategoryDefaults } from '@/lib/types';
import { ErrorText } from './FormField';
import { SaveRow } from './SaveRow';

type Values = Record<DefaultsField, string>;

const CATEGORY_KEYS = Object.keys(CATEGORIES) as Category[];

/** Nome curto na tela estreita (4 colunas), nome inteiro na tela larga e para quem usa leitor de tela. */
const COLUMNS: Record<DefaultsKey, { name: string; short: string; full: string; spoken: string; max: number }> = {
  weightG: { name: 'Peso', short: 'Peso', full: 'Peso (g)', spoken: 'Peso em gramas', max: 5 },
  lengthCm: { name: 'Comprimento', short: 'Compr.', full: 'Compr. (cm)', spoken: 'Comprimento em centímetros', max: 3 },
  widthCm: { name: 'Largura', short: 'Largura', full: 'Largura (cm)', spoken: 'Largura em centímetros', max: 3 },
  heightCm: { name: 'Altura', short: 'Altura', full: 'Altura (cm)', spoken: 'Altura em centímetros', max: 3 },
};

const ROW = 'sm:grid sm:grid-cols-[minmax(0,1.2fr)_repeat(4,minmax(0,1fr))] sm:items-center sm:gap-x-3';

function initialValues(defaults: CategoryDefaults): Values {
  const values = {} as Values;
  for (const category of CATEGORY_KEYS) {
    for (const field of DEFAULT_FIELDS) values[`${category}.${field}`] = String(defaults[category]?.[field] ?? '');
  }
  return values;
}

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** "Peso: de 1 a 30000 g. Altura: de 1 a 100 cm." — um aviso por linha da tabela, no lugar de um por célula. */
function rowError(category: Category, errors: DefaultsFieldErrors): string {
  return DEFAULT_FIELDS.filter((f) => errors[`${category}.${f}`])
    .map((f) => `${COLUMNS[f].name}: ${lower(errors[`${category}.${f}`]!)}`)
    .join(' ');
}

type Props = {
  defaults: CategoryDefaults;
  action?: (prev: SettingsState, formData: FormData) => Promise<SettingsState>;
};

export function DefaultsForm({ defaults, action = saveDefaultsAction }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const [values, setValues] = useState<Values>(() => initialValues(defaults));
  const [errors, setErrors] = useState<DefaultsFieldErrors>({});
  const [message, setMessage] = useState('');
  const [dirty, setDirty] = useState(false);
  const [focusOn, setFocusOn] = useState<DefaultsField | null>(null);

  const showErrors = useCallback((found: DefaultsFieldErrors, text?: string) => {
    const count = Object.keys(found).length;
    setErrors(found);
    setMessage(text ?? (count === 0 ? '' : count === 1 ? 'Confira o campo destacado.' : `Confira os ${count} campos destacados.`));
    const first = CATEGORY_KEYS.flatMap((c) => DEFAULT_FIELDS.map((f) => `${c}.${f}` as DefaultsField)).find((name) => found[name]);
    if (first) setFocusOn(first);
  }, []);

  useEffect(() => {
    if (state.fieldErrors || state.message) showErrors((state.fieldErrors ?? {}) as DefaultsFieldErrors, state.message);
  }, [state, showErrors]);

  useEffect(() => {
    if (!focusOn) return;
    document.getElementById(`df-${focusOn}`)?.focus();
    setFocusOn(null);
  }, [focusOn]);

  function change(name: DefaultsField, value: string) {
    setValues((v) => ({ ...v, [name]: value }));
    setDirty(true);
    if (errors[name]) setErrors(({ [name]: _fixed, ...rest }) => rest);
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const data = new FormData(e.currentTarget);
    const parsed = parseDefaultsForm(data);
    if (!parsed.ok) {
      showErrors(parsed.fieldErrors);
      return;
    }
    setErrors({});
    setMessage('');
    setDirty(false);
    startTransition(() => formAction(data));
  }

  const saved = state.saved && !dirty && !message && !pending;

  return (
    <form action={formAction} onSubmit={submit} noValidate>
      <p className="text-sm text-ink-soft">Peso em gramas (g) e medidas da caixa em centímetros (cm).</p>

      <div aria-hidden="true" className={`${ROW} caps mt-4 hidden border-b border-line pb-2 text-ink-soft`}>
        <span>Categoria</span>
        {DEFAULT_FIELDS.map((f) => (
          <span key={f}>{COLUMNS[f].full}</span>
        ))}
      </div>

      <div className="mt-2 sm:mt-0">
        {CATEGORY_KEYS.map((category) => {
          const problem = rowError(category, errors);
          const titleId = `df-${category}`;
          return (
            <div key={category} role="group" aria-labelledby={titleId} className={`${ROW} border-b border-line py-3`}>
              <p id={titleId} className="mb-1.5 font-semibold sm:mb-0">
                {CATEGORIES[category]}
              </p>
              <div className="grid grid-cols-4 gap-x-2 sm:contents">
                {DEFAULT_FIELDS.map((f) => {
                  const name = `${category}.${f}` as const;
                  const id = `df-${name}`;
                  return (
                    <div key={f} className="min-w-0">
                      <label htmlFor={id} className="mb-1 block text-xs font-semibold sm:sr-only">
                        <span aria-hidden="true" className="sm:hidden">
                          {COLUMNS[f].short}
                        </span>
                        <span className="sr-only">{COLUMNS[f].spoken}</span>
                      </label>
                      <input
                        id={id}
                        name={name}
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={COLUMNS[f].max}
                        enterKeyHint={f === 'heightCm' ? 'done' : 'next'}
                        value={values[name]}
                        onChange={(e) => change(name, e.target.value)}
                        aria-required="true"
                        aria-invalid={errors[name] ? true : undefined}
                        aria-describedby={problem ? `${titleId}-erro` : undefined}
                        className="field px-1! text-center tabular-nums aria-invalid:border-accent"
                      />
                    </div>
                  );
                })}
              </div>
              {problem && (
                <div className="sm:col-span-5">
                  <ErrorText id={`${titleId}-erro`}>{problem}</ErrorText>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <SaveRow label="Salvar pesos e caixas" pending={pending} message={message} savedText={saved ? 'Pesos e caixas salvos.' : ''} />
    </form>
  );
}
