'use client';

import { startTransition, useActionState, useCallback, useEffect, useState } from 'react';
import { saveOriginAction, type SettingsState } from '@/app/painel/(protegido)/configuracoes/actions';
import { lookupCep, maskCep, maskCpf, maskPhone, UFS } from '@/lib/br-fields';
import { onlyDigits } from '@/lib/cpf';
import { parseOriginForm, type OriginField, type OriginFieldErrors } from '@/lib/settings/form';
import type { Origin } from '@/lib/types';
import { Field, SelectField } from './FormField';
import { SaveRow } from './SaveRow';

type Values = Record<OriginField, string>;

/** Ordem dos campos na tela: o foco vai para o primeiro com erro. */
const ORDER: OriginField[] = ['name', 'cpf', 'phone', 'email', 'cep', 'street', 'number', 'complement', 'district', 'city', 'state'];

const EMPTY: Values = { name: '', cpf: '', phone: '', email: '', cep: '', street: '', number: '', complement: '', district: '', city: '', state: '' };

const MASKS: Partial<Record<OriginField, (value: string) => string>> = { cpf: maskCpf, phone: maskPhone, cep: maskCep };

function initialValues(origin: Origin | null): Values {
  if (!origin) return EMPTY;
  const { address } = origin;
  return {
    name: origin.name, cpf: maskCpf(origin.cpf), phone: maskPhone(origin.phone), email: origin.email,
    cep: maskCep(address.cep), street: address.street, number: address.number, complement: address.complement,
    district: address.district, city: address.city, state: address.state,
  };
}

function Group({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="float-left mb-3 w-full text-sm font-semibold">{legend}</legend>
      <div className="clear-both grid grid-cols-6 items-start gap-x-3 gap-y-4">{children}</div>
    </fieldset>
  );
}

type Props = {
  /** Endereço salvo; sem ele o formulário começa vazio. */
  origin: Origin | null;
  action?: (prev: SettingsState, formData: FormData) => Promise<SettingsState>;
};

export function OriginForm({ origin, action = saveOriginAction }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const [values, setValues] = useState<Values>(() => initialValues(origin));
  const [errors, setErrors] = useState<OriginFieldErrors>({});
  const [message, setMessage] = useState('');
  const [dirty, setDirty] = useState(false);
  const [focusOn, setFocusOn] = useState<OriginField | null>(null);
  // O ViaCEP só é consultado quando a Fran muda o CEP: abrir a tela não pode trocar o endereço que já está salvo.
  const [lookupFor, setLookupFor] = useState<string | null>(null);
  const [addressNote, setAddressNote] = useState('');

  const showErrors = useCallback((found: OriginFieldErrors, text?: string) => {
    const count = Object.keys(found).length;
    setErrors(found);
    setMessage(text ?? (count === 0 ? '' : count === 1 ? 'Confira o campo destacado.' : `Confira os ${count} campos destacados.`));
    const first = ORDER.find((field) => found[field]);
    if (first) setFocusOn(first);
  }, []);

  // Resposta do servidor: é ele quem decide, mesmo que o navegador já tenha conferido.
  useEffect(() => {
    if (state.fieldErrors || state.message) showErrors((state.fieldErrors ?? {}) as OriginFieldErrors, state.message);
  }, [state, showErrors]);

  useEffect(() => {
    if (!focusOn) return;
    document.getElementById(`of-${focusOn}`)?.focus();
    setFocusOn(null);
  }, [focusOn]);

  // CEP completo digitado: o ViaCEP adianta rua, bairro, cidade e UF. Se falhar, a Fran preenche à mão.
  useEffect(() => {
    if (!lookupFor) return;
    const ctrl = new AbortController();
    lookupCep(lookupFor, ctrl.signal).then((filled) => {
      if (!filled) return;
      setValues((v) => ({ ...v, ...filled }));
      setErrors((e) => {
        const next = { ...e };
        for (const key of Object.keys(filled) as OriginField[]) delete next[key];
        return next;
      });
      setAddressNote('Endereço preenchido pelo CEP. Confira e complete com o número.');
    });
    return () => ctrl.abort();
  }, [lookupFor]);

  function change(field: OriginField, raw: string) {
    const value = MASKS[field]?.(raw) ?? raw;
    setValues((v) => ({ ...v, [field]: value }));
    setDirty(true);
    if (errors[field]) setErrors(({ [field]: _fixed, ...rest }) => rest);
    if (field === 'cep') {
      setAddressNote('');
      const digits = onlyDigits(value);
      setLookupFor(digits.length === 8 ? digits : null);
    }
  }

  // Com JavaScript, o envio é feito aqui (`preventDefault` + `startTransition`) e `action` não roda: o React limparia o formulário
  // depois da ação e a lista de UF voltaria ao valor antigo. Sem JavaScript (antes de carregar), `action` faz um POST e os dados
  // não vão para o endereço da página.
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const data = new FormData(e.currentTarget);
    const parsed = parseOriginForm(data);
    if (!parsed.ok) {
      showErrors(parsed.fieldErrors);
      return;
    }
    setErrors({});
    setMessage('');
    setDirty(false); // a confirmação que chegar agora é deste salvamento
    startTransition(() => formAction(data));
  }

  const input = (field: OriginField) => ({
    id: `of-${field}`,
    name: field,
    value: values[field],
    error: errors[field],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => change(field, e.target.value),
  });

  const saved = state.saved && !dirty && !message && !pending;

  return (
    <form action={formAction} onSubmit={submit} noValidate>
      {!origin && (
        <p className="mb-5 text-sm text-ink-soft">Ainda não preenchido. Sem este endereço não dá para gerar etiquetas.</p>
      )}

      <div className="grid gap-8">
        <Group legend="Quem envia">
          <Field {...input('name')} label="Nome completo" autoComplete="name" autoCapitalize="words" maxLength={120} enterKeyHint="next" className="col-span-6" />
          <Field
            {...input('cpf')}
            label="CPF"
            inputMode="numeric"
            autoComplete="off"
            placeholder="000.000.000-00"
            enterKeyHint="next"
            hint="Os Correios pedem o CPF de quem envia."
            className="col-span-6 sm:col-span-3"
          />
          <Field
            {...input('phone')}
            label="Telefone"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="(00) 00000-0000"
            enterKeyHint="next"
            className="col-span-6 sm:col-span-3"
          />
          <Field
            {...input('email')}
            label="E-mail"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={200}
            enterKeyHint="next"
            className="col-span-6"
          />
        </Group>

        <Group legend="De onde sai o pacote">
          <Field
            {...input('cep')}
            label="CEP"
            inputMode="numeric"
            autoComplete="postal-code"
            placeholder="00000-000"
            enterKeyHint="next"
            hint={addressNote || undefined}
            className="col-span-6 sm:col-span-3"
          />
          <p role="status" className="sr-only">
            {addressNote}
          </p>
          <Field {...input('street')} label="Rua" autoComplete="address-line1" maxLength={200} enterKeyHint="next" className="col-span-6" />
          <Field {...input('number')} label="Número" autoComplete="off" maxLength={20} enterKeyHint="next" className="col-span-2" />
          <Field {...input('complement')} label="Complemento" optional autoComplete="address-line2" maxLength={100} enterKeyHint="next" className="col-span-4" />
          <Field {...input('district')} label="Bairro" autoComplete="address-level3" maxLength={100} enterKeyHint="next" className="col-span-6 sm:col-span-3" />
          <Field {...input('city')} label="Cidade" autoComplete="address-level2" maxLength={100} enterKeyHint="next" className="col-span-4 sm:col-span-2" />
          <SelectField
            id="of-state"
            name="state"
            label="UF"
            options={UFS}
            autoComplete="address-level1"
            value={values.state}
            error={errors.state}
            onChange={(e) => change('state', e.target.value)}
            className="col-span-2 sm:col-span-1"
          />
        </Group>
      </div>

      <SaveRow
        label="Salvar endereço"
        pending={pending}
        message={message}
        savedText={saved ? 'Endereço de envio salvo.' : ''}
      />
    </form>
  );
}
