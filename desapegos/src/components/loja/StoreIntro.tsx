import { RESERVE_MINUTES } from '@/lib/constants';

/** Apresentação da página inicial: só o título e a frase, para as peças aparecerem logo na primeira tela. */
export function StoreIntro() {
  return (
    <div className="pt-5 pb-3 sm:pt-9 sm:pb-5">
      <h1 className="display text-title">
        Do meu closet <span className="mark">para o seu</span>
      </h1>
      <p className="mt-1.5 max-w-[34rem] text-ink-soft">Peças que fizeram parte dos meus looks, prontas para novas histórias.</p>
    </div>
  );
}

export function AboutFran() {
  return (
    <section aria-labelledby="sobre" className="grid gap-3 border-t border-line pt-8 sm:grid-cols-[minmax(0,1fr)_2fr] sm:gap-10">
      <h2 id="sobre" className="display text-heading">
        Sobre a Fran
      </h2>
      <div className="max-w-[34rem]">
        {/* TEXTO PARA REVISÃO DO ARTHUR */}
        <p>
          Sou criadora de conteúdo de moda e, com o tempo, meu closet ganhou muitas peças da Farm, Renner, Riachuelo, C&amp;A e Shein.
          Aqui eu passo adiante as que já cumpriram seu papel nos meus looks. São peças do meu closet, cada uma única.
        </p>
        <p className="mt-3">
          <a
            href="https://www.instagram.com/fran.calheira"
            className="inline-flex min-h-11 items-center font-semibold underline decoration-1 underline-offset-[0.3em]"
          >
            @fran.calheira no Instagram
          </a>
        </p>
      </div>
    </section>
  );
}

export function HowItWorks() {
  const steps = [
    ['Envio pelos Correios', 'PAC ou SEDEX, com o frete calculado pelo seu CEP.'],
    ['Pagamento pelo Mercado Pago', 'Você finaliza a compra no ambiente seguro do Mercado Pago.'],
    ['Peça reservada', `Enquanto você paga, a peça fica reservada para você por ${RESERVE_MINUTES} minutos.`],
  ] as const;

  return (
    <section aria-labelledby="como-funciona" className="grid gap-3 border-t border-line pt-8 sm:grid-cols-[minmax(0,1fr)_2fr] sm:gap-10">
      <h2 id="como-funciona" className="display text-heading">
        Como funciona
      </h2>
      <div className="max-w-[34rem]">
        <ul role="list" className="grid gap-3">
          {steps.map(([title, text]) => (
            <li key={title}>
              <p className="font-semibold">{title}</p>
              <p className="text-ink-soft">{text}</p>
            </li>
          ))}
        </ul>
        <p className="mt-5">Por serem peças únicas de desapego, não fazemos trocas nem devoluções. Tire suas dúvidas antes de comprar.</p>
      </div>
    </section>
  );
}
