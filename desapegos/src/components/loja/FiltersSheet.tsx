'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { Button } from '@/components/ui/Button';
import { CATEGORIES, CONDITIONS, SIZES, SIZE_LABELS, type Category, type Condition, type Size } from '@/lib/catalog';

/** Filtros que moram na folha. `min`/`max` em reais inteiros, como texto ('' = sem limite). */
export type SheetFilters = { categoria: Category | ''; tamanho: Size[]; estado: Condition[]; min: string; max: string };

const EMPTY: SheetFilters = { categoria: '', tamanho: [], estado: [], min: '', max: '' };

const countActive = (f: SheetFilters) =>
  (f.categoria ? 1 : 0) + f.tamanho.length + f.estado.length + (f.min ? 1 : 0) + (f.max ? 1 : 0);

/** Parte da URL atual para preservar busca, ordenação e marca; qualquer mudança volta para a página 1. */
function listingUrl(change: (sp: URLSearchParams) => void): string {
  const sp = new URLSearchParams(window.location.search);
  change(sp);
  sp.delete('pagina');
  const qs = sp.toString().replace(/%2C/g, ',');
  return qs ? `/?${qs}` : '/';
}

function setOrDelete(sp: URLSearchParams, key: string, value: string) {
  if (value) sp.set(key, value);
  else sp.delete(key);
}

const ICON = {
  'aria-hidden': true,
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

function Chip({
  label,
  checked,
  onChange,
  fill = false,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Ocupa a célula inteira da grade (tamanhos); sem isso a largura acompanha o texto. */
  fill?: boolean;
}) {
  return (
    <label className="relative flex cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer absolute inset-0 size-full cursor-pointer opacity-0"
      />
      <span
        className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border-[1.5px] border-ink text-sm font-semibold whitespace-nowrap transition-colors duration-150 ease-out peer-checked:bg-ink peer-checked:text-paper peer-focus-visible:outline-2 peer-focus-visible:outline-offset-[3px] peer-focus-visible:outline-ink ${
          fill ? 'flex-1 px-1' : 'px-4'
        }`}
      >
        {label}
      </span>
    </label>
  );
}

function RadioChip({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="relative flex cursor-pointer">
      <input
        type="radio"
        name="categoria"
        checked={checked}
        onChange={onChange}
        className="peer absolute inset-0 size-full cursor-pointer opacity-0"
      />
      <span className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border-[1.5px] border-ink px-4 text-sm font-semibold whitespace-nowrap transition-colors duration-150 ease-out peer-checked:bg-ink peer-checked:text-paper peer-focus-visible:outline-2 peer-focus-visible:outline-offset-[3px] peer-focus-visible:outline-ink">
        {label}
      </span>
    </label>
  );
}

function Group({ legend, grid = false, children }: { legend: string; grid?: boolean; children: React.ReactNode }) {
  return (
    <fieldset className="border-t border-line py-5 first:border-t-0 first:pt-1">
      <legend className="caps float-left mb-3 w-full">{legend}</legend>
      {/* Tamanhos em grade de 5: a primeira linha fica com as letras (PP a GG), as seguintes com os números. */}
      <div className={`clear-both gap-2 ${grid ? 'grid grid-cols-5' : 'flex flex-wrap'}`}>{children}</div>
    </fieldset>
  );
}

export function FiltersSheet({ applied }: { applied: SheetFilters }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const minId = useId();
  const maxId = useId();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<SheetFilters>(applied);
  const [isPending, startTransition] = useTransition();
  const closeWhenDone = useRef(false);

  const activeCount = countActive(applied);

  // A página de trás não rola enquanto a folha está aberta (compensa a barra de rolagem para nada pular).
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const { overflow, paddingRight } = root.style;
    const scrollbar = window.innerWidth - root.clientWidth;
    root.style.overflow = 'hidden';
    if (scrollbar > 0) root.style.paddingRight = `${scrollbar}px`;
    return () => {
      root.style.overflow = overflow;
      root.style.paddingRight = paddingRight;
    };
  }, [open]);

  // A folha só fecha quando a lista nova chegou: quem aplica não vê o resultado antigo piscar.
  useEffect(() => {
    if (isPending || !closeWhenDone.current) return;
    closeWhenDone.current = false;
    dialog.current?.close();
  }, [isPending]);

  function show() {
    setDraft(applied);
    setOpen(true);
    dialog.current?.showModal();
  }

  function navigate(next: SheetFilters) {
    if (isPending) return;
    let { min, max } = next;
    if (min && max && Number(min) > Number(max)) [min, max] = [max, min];
    const url = listingUrl((sp) => {
      setOrDelete(sp, 'categoria', next.categoria);
      setOrDelete(sp, 'tamanho', next.tamanho.join(','));
      setOrDelete(sp, 'estado', next.estado.join(','));
      setOrDelete(sp, 'min', min);
      setOrDelete(sp, 'max', max);
    });
    closeWhenDone.current = true;
    startTransition(() => router.push(url));
  }

  // O <dialog> modal já deixa o resto da página inerte; isto fecha o ciclo do Tab dentro da folha
  // (sem a parada na barra do navegador entre o último e o primeiro controle).
  function keepFocusInside(e: React.KeyboardEvent<HTMLDialogElement>) {
    if (e.key !== 'Tab') return;
    const items = e.currentTarget.querySelectorAll<HTMLElement>('button, input');
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function toggle<K extends 'tamanho' | 'estado'>(key: K, value: SheetFilters[K][number], on: boolean) {
    setDraft((d) => {
      const list = d[key] as string[];
      return { ...d, [key]: on ? [...list, value] : list.filter((v) => v !== value) };
    });
  }

  const price = (key: 'min' | 'max') => (e: React.ChangeEvent<HTMLInputElement>) =>
    setDraft((d) => ({ ...d, [key]: e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 6) }));

  return (
    <>
      <Button variant="secondary" size="sm" aria-haspopup="dialog" onClick={show}>
        <svg {...ICON}>
          <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
          <circle cx="16" cy="7" r="2" />
          <circle cx="8" cy="17" r="2" />
        </svg>
        Filtrar
        {activeCount > 0 && (
          <span className="grid h-6 min-w-6 place-items-center rounded-full bg-wine px-1.5 text-[0.8125rem] leading-none font-semibold text-wine-ink tabular-nums">
            <span aria-hidden="true">{activeCount}</span>
            <span className="sr-only">{activeCount === 1 ? ', 1 filtro aplicado' : `, ${activeCount} filtros aplicados`}</span>
          </span>
        )}
      </Button>

      <dialog
        ref={dialog}
        aria-modal="true"
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
        onKeyDown={keepFocusInside}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close(); // clique fora = no fundo escurecido
        }}
        className="fixed inset-x-0 top-auto bottom-0 max-h-[88dvh] w-full max-w-none flex-col overflow-hidden rounded-t-card bg-paper text-ink shadow-sheet transition-[transform,overlay,display] transition-discrete duration-300 ease-out [--from:translateY(100%)] [transform:var(--from)] backdrop:bg-scrim backdrop:opacity-0 backdrop:transition-[opacity,overlay,display] backdrop:transition-discrete backdrop:duration-300 open:flex open:[transform:none] open:backdrop:opacity-100 motion-reduce:backdrop:transition-none sm:inset-y-0 sm:right-0 sm:left-auto sm:h-dvh sm:max-h-none sm:w-[26rem] sm:rounded-none sm:rounded-l-card sm:[--from:translateX(100%)] starting:open:[transform:var(--from)] starting:open:backdrop:opacity-0"
      >
        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            navigate(draft);
          }}
        >
          <div className="flex items-center justify-between gap-4 py-2 pr-2 pl-5 sm:pt-4">
            <h2 id={titleId} className="display text-heading">
              Filtrar
            </h2>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label="Fechar filtros"
              className="grid size-11 place-items-center rounded-full transition-colors duration-150 ease-out hover:bg-well"
            >
              <svg {...ICON}>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5">
            <Group legend="Tamanho" grid>
              {SIZES.map((s) => (
                <Chip key={s} fill label={SIZE_LABELS[s]} checked={draft.tamanho.includes(s)} onChange={(on) => toggle('tamanho', s, on)} />
              ))}
            </Group>
            <Group legend="Categoria">
              <RadioChip label="Todas" checked={draft.categoria === ''} onChange={() => setDraft((d) => ({ ...d, categoria: '' }))} />
              {(Object.keys(CATEGORIES) as Category[]).map((c) => (
                <RadioChip key={c} label={CATEGORIES[c]} checked={draft.categoria === c} onChange={() => setDraft((d) => ({ ...d, categoria: c }))} />
              ))}
            </Group>
            <Group legend="Estado">
              {(Object.keys(CONDITIONS) as Condition[]).map((c) => (
                <Chip key={c} label={CONDITIONS[c]} checked={draft.estado.includes(c)} onChange={(on) => toggle('estado', c, on)} />
              ))}
            </Group>
            <Group legend="Preço">
              {([['min', minId, 'De', 'mínimo'], ['max', maxId, 'Até', 'máximo']] as const).map(([key, id, label, which]) => (
                <div key={key} className="min-w-0 flex-1 basis-32">
                  <label htmlFor={id} className="mb-1 block text-sm text-ink-soft">
                    {label} <span className="sr-only">(preço {which}, em reais)</span>
                  </label>
                  <div className="relative">
                    <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-[1.1rem] -translate-y-1/2 text-ink-soft">
                      R$
                    </span>
                    <input
                      id={id}
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      enterKeyHint="done"
                      value={draft[key]}
                      onChange={price(key)}
                      className="field pl-12 tabular-nums"
                    />
                  </div>
                </div>
              ))}
            </Group>
          </div>

          <div className="flex gap-3 border-t border-line px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {/* Com filtros valendo, limpar já atualiza a lista; sem nenhum aplicado, só desmarca o que está na folha. */}
            <Button
              variant="secondary"
              aria-disabled={countActive(draft) === 0 && activeCount === 0}
              onClick={() => (activeCount > 0 ? navigate(EMPTY) : setDraft(EMPTY))}
            >
              Limpar
            </Button>
            <Button type="submit" aria-busy={isPending} className="flex-1">
              {isPending ? 'Aplicando…' : 'Aplicar'}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}

const ORDERS = [
  ['novidades', 'Novidades'],
  ['menor-preco', 'Menor preço'],
  ['maior-preco', 'Maior preço'],
] as const;

export function SortSelect({ value }: { value: (typeof ORDERS)[number][0] }) {
  const router = useRouter();
  const id = useId();
  const [isPending, startTransition] = useTransition();

  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        Ordenar por
      </label>
      <select
        id={id}
        key={value}
        defaultValue={value}
        aria-busy={isPending}
        onChange={(e) => {
          const ordem = e.target.value;
          const url = listingUrl((sp) => setOrDelete(sp, 'ordem', ordem === 'novidades' ? '' : ordem));
          startTransition(() => router.push(url));
        }}
        className="field min-h-11 w-auto cursor-pointer appearance-none py-0 pr-10 pl-5"
      >
        {ORDERS.map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
      </select>
      <svg {...ICON} width={16} height={16} className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2">
        <path d="M6 9l6 6 6-6" />
      </svg>
    </div>
  );
}
