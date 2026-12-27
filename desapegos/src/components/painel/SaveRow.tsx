import { buttonClasses } from '@/components/ui/Button';
import { AlertIcon, CheckIcon } from './Notice';

/** Botão de salvar com o resultado ao lado: o aviso de erro e a confirmação ficam sempre ao alcance do botão. */
export function SaveRow({ label, pending, message, savedText }: { label: string; pending: boolean; message: string; savedText: string }) {
  return (
    <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
      <button type="submit" aria-disabled={pending} aria-busy={pending} className={buttonClasses({ className: 'sm:px-9!' })}>
        {pending ? 'Salvando…' : label}
      </button>
      <div className="min-w-0">
        <div role="alert">
          {message && (
            <p className="flex gap-2 text-sm leading-snug font-semibold">
              <AlertIcon className="text-accent" />
              {message}
            </p>
          )}
        </div>
        <div role="status">
          {savedText && (
            <p className="flex gap-2 text-sm leading-snug font-semibold">
              <CheckIcon className="text-success" />
              {savedText}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
