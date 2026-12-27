import type { CategoryDefaults, Origin } from '@/lib/types';
import type { SettingsState } from '@/app/painel/(protegido)/configuracoes/actions';
import { DefaultsForm } from './DefaultsForm';
import type { MeResult } from '@/lib/settings/me-result';
import { MeConnection } from './MeConnection';
import { OriginForm } from './OriginForm';

function Section({ id, title, intro, children }: { id: string; title: string; intro: string; children: React.ReactNode }) {
  return (
    <section
      aria-labelledby={id}
      className="mt-9 border-t border-line pt-6 first:mt-0 first:border-t-0 first:pt-0 lg:grid lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-x-12"
    >
      <div>
        <h2 id={id} className="display text-heading">
          {title}
        </h2>
        <p className="mt-2 max-w-[44ch] text-ink-soft">{intro}</p>
      </div>
      <div className="mt-5 min-w-0 max-w-[40rem] lg:mt-0">{children}</div>
    </section>
  );
}

type Injected = {
  originAction?: (prev: SettingsState, formData: FormData) => Promise<SettingsState>;
  defaultsAction?: (prev: SettingsState, formData: FormData) => Promise<SettingsState>;
};

type Props = {
  me: { connected: boolean; expiresAt: Date | null; env: 'sandbox' | 'production'; result: MeResult | null };
  origin: Origin | null;
  defaults: CategoryDefaults;
} & Injected;

/** Configurações do painel: conta do Melhor Envio, endereço de onde saem os pacotes e peso e caixa por categoria. */
export function SettingsView({ me, origin, defaults, originAction, defaultsAction }: Props) {
  return (
    <>
      <h1 className="display text-title">Configurações</h1>
      <div className="mt-6 sm:mt-8">
        <Section
          id="cf-me"
          title="Melhor Envio"
          intro="O Melhor Envio calcula o frete da loja e emite as etiquetas dos Correios. Conectando a sua conta, o site compra as etiquetas com o seu saldo."
        >
          <MeConnection {...me} />
        </Section>

        <Section
          id="cf-envio"
          title="Endereço de envio"
          intro="É o remetente: de onde os pacotes saem. O frete é calculado a partir deste CEP e este endereço vai na etiqueta."
        >
          <OriginForm origin={origin} action={originAction} />
        </Section>

        <Section
          id="cf-caixa"
          title="Peso e caixa"
          intro="O frete é calculado pelo peso e pelo tamanho da caixa. Cada peça usa o padrão da categoria dela, a não ser que você preencha outros valores na própria peça."
        >
          <DefaultsForm defaults={defaults} action={defaultsAction} />
        </Section>
      </div>
    </>
  );
}
