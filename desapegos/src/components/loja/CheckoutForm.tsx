'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { BRANDS, SIZE_LABELS } from '@/lib/catalog';
import { savePendingCheckout } from '@/lib/cart/pending-checkout';
import { carryRemovedNotice, useCartItems } from '@/lib/cart/use-cart-items';
import { checkoutSchema, fieldErrorsByPath } from '@/lib/checkout/schema';
import { RESERVE_MINUTES } from '@/lib/constants';
import { lookupCep, maskCep, maskCpf, maskPhone, UFS } from '@/lib/br-fields';
import { onlyDigits } from '@/lib/cpf';
import { formatBRL } from '@/lib/money';
import { NoticeIcon, PendingPaymentNotice, RemovedNotice } from './CartView';
import { SummaryItems, SummaryTotals } from './OrderSummary';

type FieldKey = 'name' | 'email' | 'cpf' | 'phone' | 'cep' | 'street' | 'number' | 'complement' | 'district' | 'city' | 'state';
type Values = Record<FieldKey, string>;
type Errors = Partial<Record<FieldKey | 'serviceId', string>>;

type FreightOption = { serviceId: 1 | 2; label: 'PAC' | 'SEDEX'; priceCents: number; days: number };
type Quote =
  | { status: 'idle' | 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; options: FreightOption[] };

const EMPTY: Values = { name: '', email: '', cpf: '', phone: '', cep: '', street: '', number: '', complement: '', district: '', city: '', state: '' };

/** Ordem dos campos na tela (o foco vai para o primeiro com erro) e o caminho de cada um no corpo do checkout. */
const FIELDS: [FieldKey, string][] = [
  ['name', 'customer.name'],
  ['email', 'customer.email'],
  ['cpf', 'customer.cpf'],
  ['phone', 'customer.phone'],
  ['cep', 'address.cep'],
  ['street', 'address.street'],
  ['number', 'address.number'],
  ['complement', 'address.complement'],
  ['district', 'address.district'],
  ['city', 'address.city'],
  ['state', 'address.state'],
];
const KEY_BY_PATH = new Map<string, FieldKey | 'serviceId'>([...FIELDS.map(([key, path]) => [path, key] as const), ['serviceId', 'serviceId']]);

const { customer, address } = checkoutSchema.shape;
/** As mesmas regras do servidor, campo a campo, para avisar ao sair do campo. */
const RULES = {
  name: customer.shape.name,
  email: customer.shape.email,
  cpf: customer.shape.cpf,
  phone: customer.shape.phone,
  cep: address.shape.cep,
  street: address.shape.street,
  number: address.shape.number,
  complement: address.shape.complement,
  district: address.shape.district,
  city: address.shape.city,
  state: address.shape.state,
} as const;

const OFFLINE = 'Não conseguimos falar com a loja. Confira sua internet e tente de novo.';
const FREIGHT_FAILED = 'Não foi possível calcular o frete agora. Tente de novo em instantes.';
const FREIGHT_OFFLINE = 'Não foi possível calcular o frete. Confira sua internet e tente de novo.';
const CEP_NOT_FOUND = 'Não encontramos esse CEP. Confira o número e tente de novo.';

const MASKS: Partial<Record<FieldKey, (value: string) => string>> = { cpf: maskCpf, phone: maskPhone, cep: maskCep };

function toErrors(byPath: Record<string, string[]>): Errors {
  const out: Errors = {};
  for (const [path, messages] of Object.entries(byPath)) {
    const key = KEY_BY_PATH.get(path);
    if (key && messages[0]) out[key] = messages[0];
  }
  return out;
}

function ErrorText({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <p id={id} className="mt-1.5 flex gap-1.5 text-sm font-semibold text-accent">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-[0.15em] shrink-0">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7.5v5.5M12 16.4v.1" />
      </svg>
      {children}
    </p>
  );
}

type FieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'id' | 'className'> & {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  className?: string;
};

function Field({ id, label, error, hint, optional = false, className, ...input }: FieldProps) {
  const describedBy = [hint && `${id}-dica`, error && `${id}-erro`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
        {optional && <span className="font-normal text-ink-soft"> (opcional)</span>}
      </label>
      <input
        id={id}
        required={!optional}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className="field aria-invalid:border-accent"
        {...input}
      />
      {hint && (
        <p id={`${id}-dica`} className="mt-1.5 text-sm text-ink-soft">
          {hint}
        </p>
      )}
      {error && <ErrorText id={`${id}-erro`}>{error}</ErrorText>}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="mt-9 min-w-0 border-t border-line pt-6 first:mt-0 first:border-t-0 first:pt-0">
      <legend className="float-left w-full">
        <h2 className="display text-heading">{title}</h2>
      </legend>
      <div className="clear-both pt-4">{children}</div>
    </fieldset>
  );
}

function FreightChoice({ option, checked, onChange }: { option: FreightOption; checked: boolean; onChange: () => void }) {
  return (
    <label className="group relative flex min-h-14 cursor-pointer items-center gap-3 rounded-card border-[1.5px] border-ink bg-paper px-4 py-3 transition-colors duration-150 ease-out has-checked:border-wine has-checked:bg-wine has-checked:text-wine-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-[3px] has-focus-visible:outline-ink">
      <input
        type="radio"
        name="frete"
        value={option.serviceId}
        checked={checked}
        onChange={onChange}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
      <span aria-hidden="true" className="grid size-5 shrink-0 place-items-center rounded-full border-[1.5px] border-current">
        <span className="size-2.5 rounded-full bg-current opacity-0 transition-opacity duration-150 ease-out group-has-checked:opacity-100" />
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block font-semibold">{option.label}</span>
        <span className="mt-0.5 block text-sm text-ink-soft group-has-checked:text-wine-ink/85">
          {option.days === 1 ? 'até 1 dia útil' : `até ${option.days} dias úteis`}
        </span>
      </span>
      <span className="shrink-0 font-semibold tabular-nums">{formatBRL(option.priceCents)}</span>
    </label>
  );
}

function Skeleton() {
  return (
    <div aria-hidden="true" className="mt-6 max-w-[36rem] animate-pulse">
      <div className="h-5 w-32 rounded-full bg-well" />
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="mt-5">
          <div className="h-3 w-28 rounded-full bg-well" />
          <div className="mt-2 h-12 rounded-full bg-well" />
        </div>
      ))}
    </div>
  );
}

export function CheckoutForm() {
  const router = useRouter();
  const { status, items, removedCount, pending, reload, dropUnavailable, startOver } = useCartItems();
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [quote, setQuote] = useState<Quote>({ status: 'idle' });
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  const [serviceId, setServiceId] = useState<1 | 2 | null>(null);
  const [formError, setFormError] = useState('');
  const [sending, setSending] = useState(false);
  const [addressNote, setAddressNote] = useState('');
  const sendingNow = useRef(false);
  // Depois de um 422 do checkout ("escolha outro frete") a nova cotação não marca nenhuma opção sozinha.
  const mustChooseFreight = useRef(false);
  const freight = useRef<HTMLFieldSetElement>(null);

  const cep = onlyDigits(values.cep);
  const idsKey = items.map((item) => item.id).join(',');
  const subtotal = items.reduce((sum, item) => sum + item.priceCents, 0);
  const options = quote.status === 'ready' ? quote.options : [];
  const chosen = options.find((o) => o.serviceId === serviceId) ?? null;

  // Sacola vazia (ou esvaziada porque as peças saíram): não há o que pagar, volta para a sacola com o aviso.
  useEffect(() => {
    if (status !== 'ready' || items.length > 0) return;
    carryRemovedNotice(removedCount);
    router.replace('/sacola');
  }, [status, items.length, removedCount, router]);

  // Voltar do Mercado Pago pelo botão do navegador traz a página do cache com o botão ainda em "Aguarde…"
  // e a sacola de antes do pedido: confere de novo, porque as peças agora estão reservadas pelo pagamento dela.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      sendingNow.current = false;
      setSending(false);
      reload();
    };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, [reload]);

  // CEP completo: o ViaCEP adianta rua, bairro, cidade e UF. Se falhar, a compradora preenche à mão.
  useEffect(() => {
    if (cep.length !== 8) return;
    const ctrl = new AbortController();
    lookupCep(cep, ctrl.signal).then((filled) => {
      if (!filled) return;
      setValues((v) => ({ ...v, ...filled }));
      setErrors((e) => {
        const next = { ...e };
        for (const key of Object.keys(filled) as FieldKey[]) delete next[key];
        return next;
      });
      setAddressNote('Endereço preenchido pelo CEP. Confira e complete com o número.');
    });
    return () => ctrl.abort();
  }, [cep]);

  // Frete: cotado quando o CEP fica completo, quando a sacola muda e em "tentar de novo".
  useEffect(() => {
    if (cep.length !== 8 || !idsKey) {
      setQuote({ status: 'idle' });
      return;
    }
    const ctrl = new AbortController();
    setQuote({ status: 'loading' });
    fetch('/api/frete', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ productIds: idsKey.split(','), cep }),
      signal: ctrl.signal,
    })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (ctrl.signal.aborted) return; // cotação antiga (CEP ou sacola já mudaram): não mexe no estado
        if (res.ok && data) {
          const found = data.options as FreightOption[];
          // Peça que saiu enquanto ela preenchia: a sacola muda e o frete é cotado de novo sem ela.
          if (data.unavailable?.length > 0) dropUnavailable(data.unavailable);
          setQuote({ status: 'ready', options: found });
          if (mustChooseFreight.current) {
            mustChooseFreight.current = false;
            setServiceId(null);
          } else {
            setServiceId((current) => {
              if (found.some((o) => o.serviceId === current)) return current;
              const cheapest = [...found].sort((a, b) => a.priceCents - b.priceCents)[0];
              return cheapest?.serviceId ?? null;
            });
            if (found.length > 0) setErrors(({ serviceId: _gone, ...rest }) => rest);
          }
        } else if (res.status === 400 || res.status === 422) {
          setQuote({ status: 'idle' });
          setServiceId(null);
          setErrors((e) => ({ ...e, cep: data?.error ?? CEP_NOT_FOUND }));
        } else {
          setQuote({ status: 'error', message: data?.error ?? FREIGHT_FAILED });
          setServiceId(null);
        }
      })
      .catch(() => {
        if (ctrl.signal.aborted) return;
        setQuote({ status: 'error', message: FREIGHT_OFFLINE });
        setServiceId(null);
      });
    return () => ctrl.abort();
  }, [cep, idsKey, quoteAttempt, dropUnavailable]);

  function change(key: FieldKey, raw: string) {
    const value = MASKS[key]?.(raw) ?? raw;
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors(({ [key]: _fixed, ...rest }) => rest);
    if (key === 'cep') {
      setAddressNote('');
      mustChooseFreight.current = false; // CEP novo é cotação nova: volta a sugerir a opção mais barata
    }
  }

  /** Ao sair de um campo preenchido, avisa na hora se ele não passa (CPF com dígito errado, e-mail sem @). */
  function check(key: FieldKey) {
    const value = values[key];
    if (!value.trim()) return;
    const result = RULES[key].safeParse(value);
    if (!result.success) setErrors((e) => ({ ...e, [key]: result.error.issues[0]?.message ?? 'Confira este campo' }));
  }

  function focusFirstError(found: Errors) {
    const first = FIELDS.find(([key]) => found[key]);
    if (first) document.getElementById(`co-${first[0]}`)?.focus();
    else if (found.serviceId) (freight.current?.querySelector<HTMLElement>('input, button') ?? freight.current)?.focus();
  }

  function missingFreightMessage(): string {
    if (quote.status === 'loading') return 'Espere o frete terminar de calcular.';
    if (quote.status === 'error') return 'Sem o frete não dá para pagar. Tente calcular de novo.';
    if (quote.status === 'ready' && quote.options.length === 0) return 'Não há entrega pelos Correios para esse CEP.';
    if (quote.status === 'ready') return 'Escolha uma opção de frete.';
    return 'Informe o CEP para calcular o frete.';
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sendingNow.current) return;

    const body = {
      productIds: items.map((item) => item.id),
      customer: { name: values.name, email: values.email, cpf: values.cpf, phone: values.phone },
      address: {
        cep: values.cep,
        street: values.street,
        number: values.number,
        complement: values.complement,
        district: values.district,
        city: values.city,
        state: values.state,
      },
      serviceId: chosen?.serviceId ?? null,
    };

    // Mesma validação do servidor antes de enviar; o frete é conferido à parte porque depende da cotação.
    const parsed = checkoutSchema.safeParse({ ...body, serviceId: body.serviceId ?? 1 });
    const found: Errors = parsed.success ? {} : toErrors(fieldErrorsByPath(parsed.error));
    if (body.serviceId === null && !found.cep) {
      // CEP com 8 dígitos que os Correios não reconhecem: o erro continua no campo do CEP.
      if (quote.status === 'idle' && cep.length === 8) found.cep = errors.cep ?? CEP_NOT_FOUND;
      else found.serviceId = missingFreightMessage();
    }
    const count = Object.keys(found).length;
    if (count > 0) {
      setErrors(found);
      setFormError(
        count === 1 ? (found.serviceId ?? 'Confira o campo destacado.') : `Confira os ${count} campos destacados.`,
      );
      focusFirstError(found);
      return;
    }

    sendingNow.current = true;
    setSending(true);
    setFormError('');
    setErrors({});
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && typeof data?.redirectUrl === 'string') {
        // As peças ficam reservadas por este pedido: se ela voltar do Mercado Pago sem pagar, a sacola reconhece o pagamento em andamento.
        if (typeof data.code === 'string') {
          savePendingCheckout({ code: data.code, productIds: body.productIds, until: Date.now() + RESERVE_MINUTES * 60_000 });
        }
        window.location.assign(data.redirectUrl); // o botão segue em "Aguarde…" até o Mercado Pago abrir
        return;
      }
      if (res.status === 400) {
        const fromServer = toErrors(data?.fieldErrors ?? {});
        setErrors(fromServer);
        setFormError(data?.error ?? 'Confira os dados destacados.');
        focusFirstError(fromServer);
      } else if (res.status === 409) {
        const taken: string[] = Array.isArray(data?.taken) ? data.taken : [];
        const dropped = dropUnavailable(taken);
        // Nada saiu de verdade: as peças estão reservadas pelo pagamento dela mesma (o aviso com as opções está no topo).
        setFormError(
          dropped === 0 && taken.length > 0
            ? 'Você tem um pagamento em andamento para essas peças.'
            : (data?.error ?? 'Alguma peça acabou de sair. Atualizamos sua sacola.'),
        );
      } else if (res.status === 422) {
        // Frete que deixou de existir (ou CEP recusado): cota de novo para ela escolher outro.
        setFormError(data?.error ?? 'Esse tipo de frete ficou indisponível. Escolha outro.');
        mustChooseFreight.current = true;
        setServiceId(null);
        setQuoteAttempt((n) => n + 1);
        freight.current?.focus();
      } else {
        // 429 (já há pedidos demais aguardando pagamento), 502 e o resto: a mensagem do servidor, sem mexer na sacola.
        setFormError(data?.error ?? 'Não conseguimos iniciar o pagamento. Tente de novo em instantes.');
      }
    } catch {
      setFormError(OFFLINE);
    }
    sendingNow.current = false;
    setSending(false);
  }

  const field = (key: FieldKey) => ({
    id: `co-${key}`,
    value: values[key],
    error: errors[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => change(key, e.target.value),
    onBlur: () => check(key),
  });

  if (status === 'error') {
    return (
      <div className="shell pt-6 sm:pt-10">
        <h1 className="display text-title">Finalizar compra</h1>
        <div role="alert" className="mt-8 max-w-[34rem]">
          <h2 className="display text-heading">Não conseguimos conferir sua sacola</h2>
          <p className="mt-2 text-ink-soft">Pode ser a conexão. Suas peças continuam guardadas neste aparelho.</p>
          <p className="mt-6">
            <Button onClick={reload}>Tentar de novo</Button>
          </p>
        </div>
      </div>
    );
  }

  if (status === 'loading' || items.length === 0) {
    return (
      <div className="shell pt-6 sm:pt-10">
        <h1 className="display text-title">Finalizar compra</h1>
        <p role="status" className="mt-0.5 py-1 text-sm text-ink-soft">
          Conferindo se as peças ainda estão disponíveis…
        </p>
        <Skeleton />
      </div>
    );
  }

  const freightStatus =
    quote.status === 'loading'
      ? 'Calculando o frete…'
      : quote.status === 'ready' && options.length > 0
        ? `${options.length === 1 ? '1 opção' : `${options.length} opções`} de frete. ${chosen ? `${chosen.label} selecionado.` : ''}`
        : '';

  return (
    <div className="shell pt-6 sm:pt-10">
      <h1 className="display text-title">Finalizar compra</h1>
      <PendingPaymentNotice pending={pending} onStartOver={startOver} className="mt-4 max-w-[40rem]" />
      <RemovedNotice count={removedCount} className="mt-4 max-w-[40rem]" />

      <form
        noValidate
        onSubmit={submit}
        className="mt-5 sm:mt-7 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:grid-rows-[auto_1fr] lg:gap-x-12"
      >
        <section aria-labelledby="co-pecas" className="lg:col-start-2 lg:row-start-1">
          <div className="flex items-center justify-between gap-4 lg:-mt-1.5">
            <h2 id="co-pecas" className="display text-heading">
              {items.length === 1 ? 'Sua peça' : 'Suas peças'}
            </h2>
            <Link href="/sacola" className="-mr-2 inline-flex min-h-11 items-center px-2 text-sm font-semibold underline decoration-1 underline-offset-[0.3em]">
              Editar sacola
            </Link>
          </div>
          <div className="mt-1">
            <SummaryItems
              items={items.map((item) => ({
                key: item.id,
                title: item.title,
                detail: `${BRANDS[item.brand]} · Tam. ${SIZE_LABELS[item.size]}`,
                priceCents: item.priceCents,
                coverPath: item.coverPath,
              }))}
            />
          </div>
        </section>

        <div className="mt-9 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mt-0">
          <Section title="Seus dados">
            <div className="grid grid-cols-6 gap-x-3 gap-y-4">
              <Field {...field('name')} label="Nome completo" name="name" autoComplete="name" autoCapitalize="words" maxLength={120} className="col-span-6" />
              <Field
                {...field('email')}
                label="E-mail"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={200}
                hint="A confirmação e o código de rastreio chegam por ele."
                className="col-span-6"
              />
              <Field
                {...field('cpf')}
                label="CPF"
                name="cpf"
                inputMode="numeric"
                autoComplete="off"
                placeholder="000.000.000-00"
                hint="Os Correios pedem o CPF de quem recebe."
                className="col-span-6 sm:col-span-3"
              />
              <Field
                {...field('phone')}
                label="Celular"
                name="tel"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="(00) 00000-0000"
                className="col-span-6 sm:col-span-3"
              />
            </div>
          </Section>

          <Section title="Endereço de entrega">
            <div className="grid grid-cols-6 gap-x-3 gap-y-4">
              <Field
                {...field('cep')}
                label="CEP"
                name="postal-code"
                inputMode="numeric"
                autoComplete="postal-code"
                placeholder="00000-000"
                className="col-span-3 sm:col-span-2"
              />
              <p role="status" className="sr-only">
                {addressNote}
              </p>
              <Field {...field('street')} label="Rua" name="address-line1" autoComplete="address-line1" maxLength={200} className="col-span-6" />
              <Field {...field('number')} label="Número" name="numero" autoComplete="off" maxLength={20} className="col-span-2" />
              <Field
                {...field('complement')}
                label="Complemento"
                name="address-line2"
                autoComplete="address-line2"
                maxLength={100}
                optional
                className="col-span-4"
              />
              <Field {...field('district')} label="Bairro" name="address-level3" autoComplete="address-level3" maxLength={100} className="col-span-6 sm:col-span-3" />
              <Field {...field('city')} label="Cidade" name="address-level2" autoComplete="address-level2" maxLength={100} className="col-span-4 sm:col-span-2" />
              <div className="col-span-2 sm:col-span-1">
                <label htmlFor="co-state" className="mb-1.5 block text-sm font-semibold">
                  UF
                </label>
                <div className="relative">
                  <select
                    id="co-state"
                    name="address-level1"
                    autoComplete="address-level1"
                    required
                    value={values.state}
                    onChange={(e) => change('state', e.target.value)}
                    aria-invalid={errors.state ? true : undefined}
                    aria-describedby={errors.state ? 'co-state-erro' : undefined}
                    className="field cursor-pointer appearance-none pr-8 pl-4 aria-invalid:border-accent"
                  >
                    <option value="" disabled hidden />
                    {UFS.map((uf) => (
                      <option key={uf} value={uf}>
                        {uf}
                      </option>
                    ))}
                  </select>
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2">
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </div>
                {errors.state && <ErrorText id="co-state-erro">{errors.state}</ErrorText>}
              </div>
            </div>
          </Section>

          <fieldset
            ref={freight}
            tabIndex={-1}
            aria-describedby={errors.serviceId ? 'co-frete-erro' : undefined}
            className="mt-9 min-w-0 border-t border-line pt-6 outline-none"
          >
            <legend className="float-left w-full">
              <h2 className="display text-heading">Frete</h2>
            </legend>
            <div className="clear-both pt-4">
              <p role="status" className="sr-only">
                {freightStatus}
              </p>
              {quote.status === 'idle' && (
                <p className="text-ink-soft">Informe o CEP para ver os preços e prazos dos Correios.</p>
              )}
              {quote.status === 'loading' && <p className="text-ink-soft">Calculando o frete…</p>}
              {quote.status === 'error' && (
                <div role="alert">
                  <p className="flex gap-2.5 leading-snug">
                    <NoticeIcon />
                    {quote.message}
                  </p>
                  <p className="mt-3">
                    <Button variant="secondary" size="sm" onClick={() => setQuoteAttempt((n) => n + 1)}>
                      Tentar de novo
                    </Button>
                  </p>
                </div>
              )}
              {quote.status === 'ready' && options.length === 0 && (
                <p role="alert" className="flex gap-2.5 leading-snug">
                  <NoticeIcon />
                  Não há entrega pelos Correios para esse CEP.
                </p>
              )}
              {options.length > 0 && (
                <div className="grid gap-2.5">
                  {options.map((option) => (
                    <FreightChoice
                      key={option.serviceId}
                      option={option}
                      checked={option.serviceId === serviceId}
                      onChange={() => {
                        setServiceId(option.serviceId);
                        setErrors(({ serviceId: _chosen, ...rest }) => rest);
                        setFormError('');
                      }}
                    />
                  ))}
                </div>
              )}
              {errors.serviceId && <ErrorText id="co-frete-erro">{errors.serviceId}</ErrorText>}
            </div>
          </fieldset>
        </div>

        <div className="mt-9 border-t border-line pt-6 lg:sticky lg:top-24 lg:col-start-2 lg:row-start-2 lg:mt-6 lg:self-start lg:border-t-0 lg:pt-0">
          <SummaryTotals
            subtotalCents={subtotal}
            pieces={items.length}
            shipping={chosen ? { label: chosen.label, cents: chosen.priceCents } : null}
          />

          <div role="alert" className={formError ? 'mt-5' : undefined}>
            {formError && (
              <p className="flex gap-2.5 rounded-card bg-well px-4 py-3 text-[0.95rem] leading-snug font-semibold">
                <NoticeIcon />
                {formError}
              </p>
            )}
          </div>

          <Button type="submit" fullWidth aria-disabled={sending} aria-busy={sending} className="mt-5">
            {sending ? 'Aguarde…' : 'Pagar com Pix ou cartão'}
          </Button>
          <p className="mt-3 text-sm text-ink-soft">
            Suas peças ficam reservadas por {RESERVE_MINUTES} minutos enquanto você paga. O pagamento é feito no Mercado Pago.
          </p>
        </div>
      </form>
    </div>
  );
}
