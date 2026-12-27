// Aviso do painel: cartão claro com ícone, o mesmo da tela de editar peça e do pedido.

export function AlertIcon({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={`mt-0.5 shrink-0 ${className}`}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5.5M12 16.4v.1" />
    </svg>
  );
}

export function CheckIcon({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`mt-0.5 shrink-0 ${className}`}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

type Props = { tone: 'success' | 'problem'; children: React.ReactNode; className?: string };

/** `success` confirma o que deu certo; `problem` diz o que falhou. O aviso só vai dentro de um `role="status"` ou `role="alert"`. */
export function Notice({ tone, children, className = '' }: Props) {
  return (
    <p className={`flex gap-2.5 rounded-card bg-well px-4 py-3 text-[0.95rem] leading-snug ${className}`}>
      {tone === 'success' ? <CheckIcon className="text-success" /> : <AlertIcon className="text-accent" />}
      <span className="min-w-0">{children}</span>
    </p>
  );
}
