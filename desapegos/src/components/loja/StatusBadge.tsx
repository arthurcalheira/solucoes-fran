import type { DisplayStatus } from '@/lib/types';

const BADGES: Record<Exclude<DisplayStatus, 'available'>, { label: string; tone: string }> = {
  reserved: { label: 'Reservada', tone: 'bg-mark text-ink' },
  sold: { label: 'Vendida', tone: 'bg-ink text-paper' },
};

type StatusBadgeProps = {
  status: DisplayStatus;
  /** Peça nova com etiqueta: o selo "Com etiqueta" só aparece enquanto ela está disponível. */
  tagged?: boolean;
  className?: string;
};

export function StatusBadge({ status, tagged = false, className }: StatusBadgeProps) {
  if (status === 'available') {
    if (!tagged) return null;
    // Vinho sobre creme: 8,74:1.
    return (
      <span className={`caps inline-flex h-6 items-center rounded-full bg-cream px-2.5 font-semibold text-wine ${className ?? ''}`}>
        Com etiqueta
      </span>
    );
  }
  const { label, tone } = BADGES[status];
  return (
    <span className={`caps inline-flex h-6 items-center rounded-full px-2.5 ${tone} ${className ?? ''}`}>{label}</span>
  );
}
