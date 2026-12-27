import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary';
type Size = 'md' | 'sm';

type StyleOptions = { variant?: Variant; size?: Size; fullWidth?: boolean; className?: string };

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-full text-center font-semibold leading-tight select-none ' +
  'transition-[transform,opacity,background-color,color] duration-150 ease-out active:scale-[0.97] ' +
  'disabled:cursor-not-allowed disabled:active:scale-100 aria-disabled:cursor-not-allowed aria-disabled:active:scale-100';

const SIZES: Record<Size, string> = {
  md: 'min-h-12 px-7 py-3 text-[0.95rem]',
  sm: 'min-h-11 px-5 py-2 text-sm',
};

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-wine text-wine-ink hover:opacity-[0.9] ' +
    'disabled:bg-well disabled:text-ink-soft disabled:hover:opacity-100 ' +
    'aria-disabled:bg-well aria-disabled:text-ink-soft aria-disabled:hover:opacity-100',
  secondary:
    'border-[1.5px] border-ink text-ink hover:bg-ink hover:text-paper ' +
    'disabled:border-line disabled:text-ink-soft disabled:hover:bg-transparent disabled:hover:text-ink-soft ' +
    'aria-disabled:border-line aria-disabled:text-ink-soft aria-disabled:hover:bg-transparent aria-disabled:hover:text-ink-soft',
};

/** Classes do botão para usar em `<Link>`/`<a>` que precisam da mesma aparência. */
export function buttonClasses({ variant = 'primary', size = 'md', fullWidth = false, className }: StyleOptions = {}): string {
  return [BASE, SIZES[size], VARIANTS[variant], fullWidth ? 'w-full' : '', className ?? ''].filter(Boolean).join(' ');
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & Omit<StyleOptions, 'className'>;

export function Button({ variant, size, fullWidth, className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={buttonClasses({ variant, size, fullWidth, className })} {...props} />;
}
