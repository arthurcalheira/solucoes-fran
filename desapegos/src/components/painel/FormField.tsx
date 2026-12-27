// Campos do painel: o mesmo rótulo, dica e aviso de erro em todas as telas (peça, configurações).

export function ErrorText({ id, children }: { id: string; children: React.ReactNode }) {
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

export const Optional = () => <span className="font-normal text-ink-soft"> (opcional)</span>;

export type FieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'id' | 'className' | 'prefix'> & {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  /** Campo opcional dentro de um grupo que já diz "(opcional)" no título: não repete no rótulo. */
  quiet?: boolean;
  /** Texto fixo dentro do campo: "R$" na frente, unidade ("cm", "g") no fim. */
  prefix?: string;
  suffix?: string;
  className?: string;
};

export function Field({ id, label, error, hint, optional = false, quiet = false, prefix, suffix, className, ...input }: FieldProps) {
  const describedBy = [hint && `${id}-dica`, error && `${id}-erro`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
        {optional && !quiet && <Optional />}
      </label>
      <div className="relative">
        {prefix && (
          <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-[1.1rem] -translate-y-1/2 text-ink-soft">
            {prefix}
          </span>
        )}
        <input
          id={id}
          type="text"
          autoComplete="off"
          aria-required={optional ? undefined : true}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`field tabular-nums aria-invalid:border-accent ${prefix ? 'pl-12' : ''} ${suffix ? 'pr-10' : ''}`}
          {...input}
        />
        {suffix && (
          <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm text-ink-soft">
            {suffix}
          </span>
        )}
      </div>
      {hint && (
        <p id={`${id}-dica`} className="mt-1.5 text-sm text-ink-soft">
          {hint}
        </p>
      )}
      {error && <ErrorText id={`${id}-erro`}>{error}</ErrorText>}
    </div>
  );
}

type SelectFieldProps = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'id' | 'className'> & {
  id: string;
  label: string;
  options: readonly string[];
  error?: string;
  className?: string;
};

/** Lista de escolha (UF): mesma altura e borda do campo de texto, com a seta desenhada por nós. */
export function SelectField({ id, label, options, error, className, ...select }: SelectFieldProps) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          aria-required="true"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-erro` : undefined}
          className="field cursor-pointer appearance-none pr-8 pl-4 aria-invalid:border-accent"
          {...select}
        >
          <option value="" disabled hidden />
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </div>
      {error && <ErrorText id={`${id}-erro`}>{error}</ErrorText>}
    </div>
  );
}
