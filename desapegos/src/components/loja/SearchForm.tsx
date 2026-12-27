'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

/** Filtros que a busca leva junto (a página volta para a 1). */
const KEEP = ['categoria', 'marca', 'tamanho', 'estado', 'min', 'max', 'ordem'] as const;

function Form({ params }: { params?: URLSearchParams }) {
  const q = params?.get('q') ?? '';
  return (
    <form action="/" role="search" className="relative w-full">
      {params &&
        KEEP.map((name) => {
          const value = params.get(name);
          return value ? <input key={name} type="hidden" name={name} value={value} /> : null;
        })}
      <label htmlFor="busca" className="sr-only">
        Buscar peça ou marca
      </label>
      <input
        id="busca"
        key={q}
        name="q"
        type="search"
        defaultValue={q}
        maxLength={60}
        enterKeyHint="search"
        autoComplete="off"
        placeholder="Buscar peça ou marca"
        className="field min-h-11 py-0 pr-12 [&::-webkit-search-cancel-button]:hidden"
      />
      <button type="submit" aria-label="Buscar" className="absolute top-0 right-0 grid size-11 place-items-center rounded-full">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="6.5" />
          <path d="M16 16l4 4" />
        </svg>
      </button>
    </form>
  );
}

function WithParams() {
  return <Form params={useSearchParams()} />;
}

/** Busca do topo: leva os filtros da URL junto, como campos ocultos. */
export function SearchForm() {
  return (
    <Suspense fallback={<Form />}>
      <WithParams />
    </Suspense>
  );
}
