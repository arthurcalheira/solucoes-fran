/**
 * Os ícones da tela, desenhados aqui.
 *
 * Um traço só (1.5, arredondado) em todos, para não parecer que vieram de lugares
 * diferentes. Nada de emoji fazendo papel de ícone.
 */

type Props = { className?: string }

const base = {
  viewBox: '0 0 20 20',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
}

export function IconeEnviar({ className }: Props) {
  return (
    <svg {...base} className={className}>
      <path d="M10 13.5V3.5M10 3.5 6.5 7M10 3.5 13.5 7" />
      <path d="M3.5 12.5v2a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-2" />
    </svg>
  )
}

export function IconeConfere({ className }: Props) {
  return (
    <svg {...base} className={className}>
      <path d="m4 10.5 4 4 8-9" />
    </svg>
  )
}

export function IconeAtencao({ className }: Props) {
  return (
    <svg {...base} className={className}>
      <circle cx="10" cy="10" r="7" />
      <path d="M10 6.5v4.5M10 13.5h.01" />
    </svg>
  )
}

export function IconeLupa({ className }: Props) {
  return (
    <svg {...base} className={className}>
      <circle cx="8.75" cy="8.75" r="5.25" />
      <path d="m12.75 12.75 3.75 3.75" />
    </svg>
  )
}

export function IconeFechar({ className }: Props) {
  return (
    <svg {...base} className={className}>
      <path d="m5.5 5.5 9 9M14.5 5.5l-9 9" />
    </svg>
  )
}

/** Gira enquanto a página espera. Único movimento que informa estado. */
export function IconeGirando({ className }: Props) {
  return (
    <svg {...base} className={className}>
      <path d="M10 3.5a6.5 6.5 0 1 1-6.13 4.33" opacity="0.9">
        <animateTransform
          attributeName="transform"
          type="rotate"
          from="0 10 10"
          to="360 10 10"
          dur="0.9s"
          repeatCount="indefinite"
        />
      </path>
    </svg>
  )
}
