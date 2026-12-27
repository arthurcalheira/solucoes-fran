'use client';

import Link from 'next/link';
import { useActionState, useCallback, useEffect, useState } from 'react';
import { saveProductAction, type SaveState } from '@/app/painel/(protegido)/pecas/actions';
import { buttonClasses } from '@/components/ui/Button';
import { BRANDS, CATEGORIES, CONDITIONS, SIZES, SIZE_LABELS, type Category } from '@/lib/catalog';
import type { AdminProduct } from '@/lib/db/admin-products-sql';
import { formatBRL, parseBRLToCents } from '@/lib/money';
import { parseProductForm, type ProductField, type ProductFieldErrors } from '@/lib/products/form';
import type { CategoryDefaults } from '@/lib/types';
import { ErrorText, Field, Optional } from './FormField';
import { PhotoPicker, type PhotoPickerStatus, type PhotoTransport } from './PhotoPicker';
import { VideoPicker, type VideoPickerStatus, type VideoTransport } from './VideoPicker';

type TextField = Exclude<ProductField, 'photos' | 'videos'>;
type Values = Record<TextField, string>;

/** Ordem dos campos na tela: o foco vai para o primeiro com erro. */
const ORDER: ProductField[] = [
  'photos', 'videos', 'title', 'brand', 'category', 'size', 'condition', 'price', 'originalPrice',
  'description', 'busto', 'cintura', 'comprimento', 'weightG', 'heightCm', 'widthCm', 'lengthCm',
];
const BOX_FIELDS: ProductField[] = ['weightG', 'heightCm', 'widthCm', 'lengthCm'];

const EMPTY: Values = {
  title: '', brand: '', category: '', size: '', condition: '', price: '', originalPrice: '', description: '',
  busto: '', cintura: '', comprimento: '', weightG: '', heightCm: '', widthCm: '', lengthCm: '',
};

/** "129,90", sem o "R$" (ele fica fixo na frente do campo). */
const money = (cents: number) => formatBRL(cents).replace(/^R\$\s*/, '');
const plain = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','));

function initialValues(p: AdminProduct | undefined): Values {
  if (!p) return EMPTY;
  return {
    title: p.title, brand: p.brand, category: p.category, size: p.size, condition: p.condition,
    price: money(p.priceCents),
    originalPrice: p.originalPriceCents ? money(p.originalPriceCents) : '',
    description: p.description,
    busto: plain(p.measurements?.busto), cintura: plain(p.measurements?.cintura), comprimento: plain(p.measurements?.comprimento),
    weightG: plain(p.weightG), heightCm: plain(p.heightCm), widthCm: plain(p.widthCm), lengthCm: plain(p.lengthCm),
  };
}

type ChoiceProps = {
  id: string;
  name: TextField;
  legend: string;
  options: readonly (readonly [value: string, label: string])[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** Grade de 5 colunas (tamanhos); sem isso cada opção tem a largura do próprio texto. */
  grid?: boolean;
};

/** Escolha única em botões grandes: um toque, sem abrir lista. */
function Choice({ id, name, legend, options, value, onChange, error, grid = false }: ChoiceProps) {
  return (
    <fieldset
      id={id}
      role="radiogroup"
      aria-required="true"
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-erro` : undefined}
      className="min-w-0"
    >
      <legend className="float-left mb-1.5 w-full text-sm font-semibold">{legend}</legend>
      <div className={`clear-both gap-2 ${grid ? 'grid max-w-md grid-cols-5' : 'flex flex-wrap'}`}>
        {options.map(([option, label]) => (
          <label key={option} className="relative flex cursor-pointer">
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="peer absolute inset-0 size-full cursor-pointer opacity-0"
            />
            <span
              className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border-[1.5px] border-ink bg-paper text-sm font-semibold whitespace-nowrap transition-colors duration-150 ease-out peer-checked:bg-ink peer-checked:text-paper peer-focus-visible:outline-2 peer-focus-visible:outline-offset-[3px] peer-focus-visible:outline-ink ${
                grid ? 'flex-1 px-1' : 'px-4'
              }`}
            >
              {label}
            </span>
          </label>
        ))}
      </div>
      {error && <ErrorText id={`${id}-erro`}>{error}</ErrorText>}
    </fieldset>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-9 border-t border-line pt-6 first:mt-0 first:border-t-0 first:pt-0">
      <h2 id={id} className="display text-heading">
        {title}
      </h2>
      <div className="mt-4 grid gap-5">{children}</div>
    </section>
  );
}

const entries = <T extends string>(o: Record<T, string>) => Object.entries(o) as [T, string][];

function focusField(field: ProductField) {
  const el = document.getElementById(`pf-${field}`);
  const target = el?.matches('fieldset') ? el.querySelector<HTMLElement>('input:checked, input') : el;
  (target ?? document.getElementById(field === 'videos' ? 'pf-videos-wrap' : 'pf-fotos'))?.focus();
}

type Props = {
  /** Peça em edição; sem ela o formulário cadastra uma nova. */
  product?: AdminProduct;
  categoryDefaults: CategoryDefaults;
  /** Confirmação do último salvamento, mostrada junto dos botões até a Fran mexer em algo. */
  saved?: { text: string; storeHref?: string } | null;
  action?: (prev: SaveState, formData: FormData) => Promise<SaveState>;
  transport?: PhotoTransport;
  videoTransport?: VideoTransport;
};

export function ProductForm({ product, categoryDefaults, saved = null, action = saveProductAction, transport, videoTransport }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const [values, setValues] = useState<Values>(() => initialValues(product));
  const [errors, setErrors] = useState<ProductFieldErrors>({});
  const [message, setMessage] = useState('');
  const [photos, setPhotos] = useState<PhotoPickerStatus>({ ready: product?.photos.length ?? 0, pending: 0, failed: 0 });
  const [videos, setVideos] = useState<VideoPickerStatus>({ ready: product?.videos?.length ?? 0, pending: 0, failed: 0 });
  const [dirty, setDirty] = useState(false);
  const [intent, setIntent] = useState<'rascunho' | 'publicar'>('rascunho');
  const [boxOpen, setBoxOpen] = useState(() => BOX_FIELDS.some((f) => initialValues(product)[f as TextField] !== ''));
  const [focusOn, setFocusOn] = useState<ProductField | null>(null);

  const status = product?.status ?? 'draft';
  const canPublish = status === 'draft';
  const defaults = values.category ? categoryDefaults[values.category as Category] : undefined;

  const showErrors = useCallback((found: ProductFieldErrors, text?: string) => {
    const count = Object.keys(found).length;
    setErrors(found);
    setMessage(text ?? (count === 0 ? '' : count === 1 ? 'Confira o campo destacado.' : `Confira os ${count} campos destacados.`));
    const first = ORDER.find((field) => found[field]);
    if (!first) return;
    if (BOX_FIELDS.includes(first)) setBoxOpen(true);
    setFocusOn(first);
  }, []);

  // Resposta do servidor: é ele quem decide, mesmo que o navegador já tenha conferido.
  useEffect(() => {
    if (state.fieldErrors || state.message) showErrors(state.fieldErrors ?? {}, state.message);
  }, [state, showErrors]);

  // O foco espera a tela desenhar ("Peso e caixa" pode estar abrindo agora).
  useEffect(() => {
    if (!focusOn) return;
    focusField(focusOn);
    setFocusOn(null);
  }, [focusOn]);

  const touch = useCallback(() => setDirty(true), []);

  function change(field: TextField, value: string) {
    setValues((v) => ({ ...v, [field]: value }));
    setDirty(true);
    if (errors[field]) setErrors(({ [field]: _fixed, ...rest }) => rest);
  }

  /** Ao sair do preço, "129" vira "129,00": a Fran vê o valor que vai para a loja. */
  function tidyPrice(field: 'price' | 'originalPrice') {
    const cents = parseBRLToCents(values[field]);
    if (cents !== null) setValues((v) => ({ ...v, [field]: money(cents) }));
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    if (pending) {
      e.preventDefault();
      return;
    }
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const publish = submitter?.value === 'publicar';
    setIntent(publish ? 'publicar' : 'rascunho');

    const parsed = parseProductForm(new FormData(e.currentTarget));
    const found: ProductFieldErrors = parsed.ok ? {} : { ...parsed.fieldErrors };
    if (photos.pending > 0) found.photos = 'Espere as fotos terminarem de enviar.';
    else if (photos.failed > 0) found.photos = 'Uma foto não foi enviada. Tente de novo nela ou remova antes de salvar.';
    else if (photos.ready === 0 && publish) found.photos = 'Adicione pelo menos uma foto para publicar.';
    else if (photos.ready === 0 && (status === 'available' || status === 'reserved')) {
      found.photos = 'Uma peça que está na loja precisa de pelo menos uma foto.';
    }

    if (videos.pending > 0) found.videos = 'Espere os vídeos terminarem de enviar.';
    else if (videos.failed > 0) found.videos = 'Um vídeo não foi enviado. Tente de novo ou remova antes de salvar.';

    if (Object.keys(found).length > 0) {
      e.preventDefault();
      showErrors(found, Object.keys(found).length === 1 && (found.photos || found.videos) ? (found.photos ?? found.videos) : undefined);
      return;
    }
    setErrors({});
    setMessage('');
    setDirty(false); // a confirmação que chegar agora é deste salvamento
  }

  const input = (field: TextField) => ({
    id: `pf-${field}`,
    name: field,
    value: values[field],
    error: errors[field],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => change(field, e.target.value),
  });

  const choice = (field: TextField) => ({
    id: `pf-${field}`,
    name: field,
    value: values[field],
    error: errors[field],
    onChange: (value: string) => change(field, value),
  });

  const saveLabel = canPublish ? 'Salvar rascunho' : 'Salvar alterações';
  const busyLabel = intent === 'publicar' ? 'Publicando…' : 'Salvando…';

  return (
    <form action={formAction} onSubmit={submit} noValidate className="lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-x-12">
      {product && <input type="hidden" name="id" value={product.id} />}

      <div className="lg:sticky lg:top-6 lg:self-start">
        <section aria-labelledby="pf-fotos-titulo">
          <h2 id="pf-fotos-titulo" className="display text-heading">
            Fotos
          </h2>
          <div id="pf-fotos" tabIndex={-1} className="mt-4 rounded-card outline-none">
            <PhotoPicker
              folder={product?.id ?? 'nova'}
              initial={product?.photos ?? []}
              inputId="pf-photos"
              errorId="pf-photos-erro"
              error={errors.photos}
              onStatus={setPhotos}
              onChange={touch}
              transport={transport}
            />
            {errors.photos && <ErrorText id="pf-photos-erro">{errors.photos}</ErrorText>}
          </div>
        </section>

        <section aria-labelledby="pf-videos-titulo" className="mt-8 border-t border-line pt-6">
          <h2 id="pf-videos-titulo" className="display text-heading">
            Vídeos <Optional />
          </h2>
          <div id="pf-videos-wrap" tabIndex={-1} className="mt-4 rounded-card outline-none">
            <VideoPicker
              folder={product?.id ?? 'nova'}
              initial={product?.videos ?? []}
              inputId="pf-videos"
              errorId="pf-videos-erro"
              error={errors.videos}
              onStatus={setVideos}
              onChange={touch}
              transport={videoTransport}
            />
            {errors.videos && <ErrorText id="pf-videos-erro">{errors.videos}</ErrorText>}
          </div>
        </section>
      </div>

      <div className="mt-9 border-t border-line pt-6 lg:mt-0 lg:border-t-0 lg:pt-0">
        <Section id="pf-sobre" title="Sobre a peça">
          <Field
            {...input('title')}
            label="Título"
            maxLength={120}
            autoCapitalize="sentences"
            enterKeyHint="next"
            placeholder="Ex.: Vestido midi estampa tucanos"
          />
          <Choice {...choice('brand')} legend="Marca" options={entries(BRANDS)} />
          <Choice {...choice('category')} legend="Categoria" options={entries(CATEGORIES)} />
          <Choice {...choice('size')} legend="Tamanho" grid options={SIZES.map((s) => [s, SIZE_LABELS[s]] as const)} />
          <Choice {...choice('condition')} legend="Estado" options={entries(CONDITIONS)} />
        </Section>

        <Section id="pf-preco" title="Preço">
          <div className="grid grid-cols-2 items-start gap-x-3">
            <Field
              {...input('price')}
              label="Preço de venda"
              prefix="R$"
              inputMode="decimal"
              enterKeyHint="next"
              placeholder="0,00"
              onBlur={() => tidyPrice('price')}
            />
            <Field
              {...input('originalPrice')}
              label="Preço original"
              optional
              prefix="R$"
              inputMode="decimal"
              enterKeyHint="next"
              placeholder="0,00"
              onBlur={() => tidyPrice('originalPrice')}
            />
          </div>
          <p className="-mt-2 text-sm text-ink-soft">
            O preço original é quanto a peça custava nova, na loja da marca. Ele aparece riscado ao lado do seu preço.
          </p>
        </Section>

        <Section id="pf-detalhes" title="Detalhes">
          <div>
            <label htmlFor="pf-description" className="mb-1.5 block text-sm font-semibold">
              Descrição
              <Optional />
            </label>
            <textarea
              id="pf-description"
              name="description"
              rows={4}
              maxLength={2000}
              value={values.description}
              onChange={(e) => change('description', e.target.value)}
              aria-invalid={errors.description ? true : undefined}
              aria-describedby={`pf-description-dica${errors.description ? ' pf-description-erro' : ''}`}
              className="field block min-h-28 resize-y rounded-card! py-3 leading-normal aria-invalid:border-accent"
            />
            <p id="pf-description-dica" className="mt-1.5 text-sm text-ink-soft">
              Tecido, caimento, quantas vezes usou, algum detalhe que a foto não mostra.
            </p>
            {errors.description && <ErrorText id="pf-description-erro">{errors.description}</ErrorText>}
          </div>

          <fieldset className="min-w-0">
            <legend className="float-left w-full text-sm font-semibold">
              Medidas
              <Optional />
            </legend>
            <p className="clear-both pt-1 text-sm text-ink-soft">Em centímetros, com a peça esticada sobre a cama.</p>
            <div className="mt-3 grid grid-cols-3 items-start gap-x-2 sm:gap-x-3">
              <Field {...input('busto')} label="Busto" optional quiet suffix="cm" inputMode="decimal" enterKeyHint="next" maxLength={6} />
              <Field {...input('cintura')} label="Cintura" optional quiet suffix="cm" inputMode="decimal" enterKeyHint="next" maxLength={6} />
              <Field {...input('comprimento')} label="Comprimento" optional quiet suffix="cm" inputMode="decimal" enterKeyHint="next" maxLength={6} />
            </div>
          </fieldset>
        </Section>

        <details
          open={boxOpen}
          onToggle={(e) => setBoxOpen(e.currentTarget.open)}
          className="group mt-9 border-y border-line"
        >
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-lg font-semibold [&::-webkit-details-marker]:hidden">
            <span>
              Peso e caixa
              <Optional />
            </span>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 transition-transform duration-150 ease-out group-open:rotate-180">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </summary>
          <div className="pb-6">
            <p className="text-sm text-ink-soft">
              {defaults
                ? `Sem preencher, o frete usa o padrão de ${CATEGORIES[values.category as Category].toLowerCase()}: ${defaults.weightG} g, em caixa de ${defaults.lengthCm} × ${defaults.widthCm} × ${defaults.heightCm} cm.`
                : 'Sem preencher, o frete usa o peso e a caixa padrão da categoria.'}{' '}
              Preencha só se esta peça for bem mais pesada ou volumosa.
            </p>
            <div className="mt-4 grid grid-cols-2 items-start gap-x-3 gap-y-4 sm:grid-cols-4">
              <Field {...input('weightG')} label="Peso" optional quiet suffix="g" inputMode="numeric" enterKeyHint="next" maxLength={5} placeholder={defaults ? String(defaults.weightG) : undefined} />
              <Field {...input('lengthCm')} label="Comprimento" optional quiet suffix="cm" inputMode="numeric" enterKeyHint="next" maxLength={3} placeholder={defaults ? String(defaults.lengthCm) : undefined} />
              <Field {...input('widthCm')} label="Largura" optional quiet suffix="cm" inputMode="numeric" enterKeyHint="next" maxLength={3} placeholder={defaults ? String(defaults.widthCm) : undefined} />
              <Field {...input('heightCm')} label="Altura" optional quiet suffix="cm" inputMode="numeric" enterKeyHint="done" maxLength={3} placeholder={defaults ? String(defaults.heightCm) : undefined} />
            </div>
          </div>
        </details>
      </div>

      <div className="sticky bottom-0 z-20 -mx-4 mt-8 border-t border-line bg-cream px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6 lg:col-span-2">
        <div className="sm:flex sm:items-center sm:justify-between sm:gap-6">
          <div className="min-w-0">
            <div role="alert">
              {message && (
                <p className="mb-3 flex gap-2 text-sm leading-snug font-semibold sm:mb-0">
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-accent">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7.5v5.5M12 16.4v.1" />
                  </svg>
                  {message}
                </p>
              )}
            </div>
            <div role="status">
              {saved && !dirty && !message && !pending && (
                <p className="mb-3 flex flex-wrap items-center gap-x-2 text-sm leading-snug sm:mb-0">
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-success">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                  <span className="font-semibold">{saved.text}</span>
                  {saved.storeHref && (
                    <Link href={saved.storeHref} className="inline-flex min-h-11 items-center font-semibold underline decoration-1 underline-offset-[0.3em]">
                      Ver na loja
                    </Link>
                  )}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 gap-3">
            <button
              type="submit"
              name="intent"
              value="rascunho"
              aria-disabled={pending}
              aria-busy={pending && intent === 'rascunho'}
              className={buttonClasses({ variant: canPublish ? 'secondary' : 'primary', className: canPublish ? 'px-5!' : 'flex-1 sm:flex-none' })}
            >
              {pending && intent === 'rascunho' ? busyLabel : saveLabel}
            </button>
            {canPublish && (
              <button
                type="submit"
                name="intent"
                value="publicar"
                aria-disabled={pending}
                aria-busy={pending && intent === 'publicar'}
                className={buttonClasses({ className: 'flex-1 px-4! sm:flex-none sm:px-9!' })}
              >
                {pending && intent === 'publicar' ? busyLabel : 'Publicar'}
              </button>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
