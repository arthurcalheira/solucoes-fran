// src/data/pages.mjs

// Os mesmos dois grupos valem para todas as páginas do site — cada uma soma
// os dois ao invés de mostrar só um.
// Ficam numa constante só porque estavam copiados página a página e os rótulos
// já tinham divergido em três versões diferentes para o mesmo link.
// `stores` são os slugs das lojas que cada grupo cobre. Só o hub usa esse
// campo, para o cartão do grupo mostrar de quais lojas ele avisa em vez de
// só repetir o rótulo — as outras páginas continuam lendo só label e url.
const offerGroups = [
  {
    label: 'Grupo Farm / Dress to',
    // endereço da landing do anúncio (/grupos/<slug>): mudar quebra a URL do anúncio
    slug: 'farm-dressto',
    stores: ['home', 'dressto'],
    url: 'https://chat.whatsapp.com/IGIZBCSYpbS68vIv32HkRJ?s=cl&p=i&mlu=4&ilr=4&iam=0',
  },
  {
    label: 'Grupo Renner / RCHLO / C&A',
    slug: 'renner-riachuelo-cea',
    stores: ['renner', 'riachuelo', 'franindica'],
    url: 'https://chat.whatsapp.com/GCoPWAJWHvW6YX3GIfRZxF?s=cl&p=i&ilr=4&iam=0',
  },
];

// Grupo de achadinhos (2026-09-26): produtos variados de vários marketplaces,
// não de uma loja parceira. Fica fora de offerGroups de propósito — as páginas
// de loja só oferecem os grupos das lojas; este aparece na faixa de grupos do
// hub e na sua landing de anúncio (/grupos/achadinhos). Os marketplaces citados
// são os que a dona escolheu.
export const achadinhosGroup = {
  label: 'Grupo de achadinhos',
  slug: 'achadinhos',
  marketplaces: ['Shopee', 'Amazon', 'Mercado Livre', 'Shein'],
  url: 'https://chat.whatsapp.com/LAUSupgcVpcJeQOszczPfq?mode=gi_t',
};

export const heroPages = {
  home: {
    store: 'Farm',
    highlight: '10% OFF a partir de R$ 399',
    accent: '#D4E000',
    accentText: 'var(--ink)',
    eyebrow: 'Código de vendedora',
    code: '7B1313',
    intro:
      'Copie o código, clique no botão e aproveite descontos exclusivos nas suas compras.',
    ctaLabel: 'Copiei o código, ir para a loja',
    benefits: [
      {
        title: '10% OFF',
        description:
          'Use o código de vendedora 7B1313 e ganhe 10% de desconto em compras a partir de R$ 399,00',
      },
    ],
    storeUrl: 'https://www.farmrio.com.br/?utm_campaign=7b1313',
    instagramUrl: 'https://www.instagram.com/fran.calheira',
    groups: offerGroups,
  },
  live: {
    store: 'Live',
    highlight: '10% OFF + frete grátis + cashback',
    accent: '#A08B7C',
    accentText: 'var(--ink)',
    // Na Live o desconto é um voucher (a dona confirmou em 2026-09-20). O valor
    // do código, FRANCALHEIRA, não mudou — só a palavra em volta dele.
    eyebrow: 'Voucher de vendedora',
    codeLabel: 'Seu voucher',
    code: 'FRANCALHEIRA',
    intro:
      'Copie o voucher, clique no botão e aproveite descontos exclusivos nas suas compras.',
    ctaLabel: 'Copiei o voucher, ir para a loja',
    benefits: [
      {
        title: '10% OFF',
        description:
          'Use o voucher de vendedora FRANCALHEIRA e ganhe 10% de desconto, frete grátis e cashback',
      },
    ],
    storeUrl: 'https://www.liveoficial.com.br/',
    instagramUrl: 'https://www.instagram.com/fran.calheira',
    groups: offerGroups,
  },
};

export const couponCardPages = {
  riachuelo: {
    store: 'Riachuelo',
    highlight: '10% OFF a partir de R$ 99',
    accent: '#00A651',
    accentText: 'var(--ink)',
    eyebrow: 'Cupom de desconto',
    codeLabel: 'Seu cupom',
    code: 'FRANCALHEIRA',
    ctaLabel: 'Retirar cupom na loja',
    benefits: [
      {
        title: '10% OFF',
        description:
          'Use o cupom FRANCALHEIRA e ganhe 10% de desconto em compras a partir de R$ 99,00',
      },
    ],
    storeUrl: 'https://tidd.ly/47QfG1s',
    photo: 'verde-telefone',
    instagramUrl: 'https://www.instagram.com/fran.calheira',
    groups: offerGroups,
  },
  renner: {
    store: 'Renner',
    highlight: '15% OFF',
    accent: '#B30931',
    accentText: '#ffffff',
    eyebrow: 'Cupom de desconto',
    codeLabel: 'Seu cupom',
    code: 'FRANCALHEIRA',
    ctaLabel: 'Retirar cupom na loja',
    benefits: [
      {
        title: '15% OFF',
        description: 'Use o cupom FRANCALHEIRA e ganhe 15% de desconto nas suas compras',
      },
    ],
    // Link geral de afiliada da Renner, confirmado pela dona em 2026-09-20
    // (substitui tidd.ly/4fUB3DA, que era o link antigo da campanha).
    storeUrl: 'https://tidd.ly/4ywSP6S',
    photo: 'tropical-corpo',
    instagramUrl: 'https://www.instagram.com/fran.calheira',
    groups: offerGroups,
  },
};

export const voucherPages = {
  voucherzzmall: {
    store: 'ZZ Mall',
    highlight: '10% OFF',
    accent: '#3D2B1F',
    accentText: '#ffffff',
    eyebrow: 'Voucher de vendedora',
    code: 'ZZCUPOM4452',
    ctaLabel: 'Copiei o código, ir para a loja',
    benefits: [
      {
        title: '10% OFF',
        description: 'Use o voucher ZZCUPOM4452 e ganhe 10% de desconto nas suas compras',
      },
    ],
    storeUrl: 'https://zzmall.com.br/?influ=cupomdafran',
    photo: 'branco-sentada',
    groups: offerGroups,
  },
};

export const sellerCodePages = {
  'oh-boy': {
    store: 'Oh Boy',
    highlight: 'Frete grátis acima de R$ 450',
    accent: '#C9A876',
    accentText: 'var(--ink)',
    eyebrow: 'Código de vendedora',
    code: 'BG37',
    intro: 'Basta adicionar o código na mochila e aproveitar.',
    ctaLabel: 'Copiei o código, ir para a loja',
    storeUrl: 'https://www.ohboy.com.br/',
    photo: 'tropical-sentada',
    benefits: [
      {
        title: '20% OFF',
        description:
          'Use o cupom: BEMVINDA20 e tenha 20% de desconto adicional na sua primeira compra',
      },
      {
        title: 'Frete Grátis',
        description:
          'Use o código de vendedora BG37 e tenha frete grátis em compras acima de R$ 450,00',
      },
      {
        // Era "10% de CashBack pagando com AME". A Oh Boy não cita mais a AME
        // em lugar nenhum e anuncia 15% no próprio site (conferido 2026-09-19).
        title: '15% de cashback',
        description: 'A Oh Boy oferece 15% de cashback nas compras pelo site.',
      },
    ],
    helpLabel: 'Precisa de Ajuda? Clique Aqui!',
    helpUrl: 'https://wa.link/ymk973',
    groups: offerGroups,
  },
  mariafilo: {
    // Desativada pela dona em 2026-09-20 (o código/parceria não está mais ativo).
    // Fora do sitemap, dos testes de build e redirecionada em vercel.json.
    // Para reativar: `inactive: false`, renomear src/pages/_mariafilo.astro de
    // volta, tirar o redirect e rodar scripts/gen-og.mjs mariafilo.
    inactive: true,
    store: 'Maria Filó',
    accent: '#A84416',
    accentText: '#ffffff',
    eyebrow: 'Código de vendedora',
    code: '7C2336',
    intro: 'Basta adicionar o código na mochila e aproveitar.',
    ctaLabel: 'Copiei o código, ir para a loja',
    storeUrl: 'https://www.mariafilo.com.br/?utm_campaign=7c2336',
    photo: 'tropical-retrato',
    benefits: [
      {
        title: 'Frete Grátis',
        description: 'Use o código da vendedora e tenha frete grátis acima de R$350,00',
      },
      {
        title: 'Primeira Compra?',
        description:
          'Utilize o cupom BEMVINDA15 e ganhe 15% OFF na primeira compra. *Desconto não cumulativo com peças promocionais. **Válido apenas para peças da coleção',
      },
    ],
    helpLabel: 'Quero Conseguir uma Oferta Especial',
    helpUrl: 'https://www.instagram.com/fran.calheira',
    groups: offerGroups,
  },
  animale: {
    store: 'Animale',
    highlight: '15% OFF + frete grátis',
    accent: '#141414',
    accentText: '#ffffff',
    eyebrow: 'Código de vendedora',
    code: '7C2336',
    intro: 'Basta adicionar o código na mochila e aproveitar.',
    ctaLabel: 'Copiei o código, ir para a loja',
    storeUrl: 'https://www.animale.com.br/?utm_campaign=7c2336',
    photo: 'branco-sentada',
    benefits: [
      {
        title: '15% OFF',
        description: 'Use o código de vendedora 7C2336 e ganhe 15% de desconto nas suas compras',
      },
      {
        title: 'Frete Grátis',
        description: 'Use o código da vendedora e tenha frete grátis em qualquer compra',
      },
    ],
    helpLabel: 'Quero Conseguir uma Oferta Especial',
    helpUrl: 'https://www.instagram.com/fran.calheira',
    groups: offerGroups,
  },
  fabula: {
    store: 'Fábula',
    highlight: '10% OFF + frete grátis acima de R$ 198',
    accent: '#6EC1E4',
    accentText: 'var(--ink)',
    eyebrow: 'Código de vendedora',
    code: '7B1313',
    intro: 'Basta adicionar o código na mochila e aproveitar.',
    ctaLabel: 'Copiei o código, ir para a loja',
    storeUrl: 'https://www.afabula.com.br/?utm_campaign=7b1313',
    photo: 'azul-animada',
    benefits: [
      {
        title: '10% OFF',
        description: 'Use o código de vendedora 7B1313 e ganhe 10% de desconto nas suas compras',
      },
      {
        title: 'Frete Grátis',
        description: 'Use o código de vendedora 7B1313 e tenha frete grátis em compras acima de R$ 198,00',
      },
    ],
    helpLabel: 'Precisa de ajuda? Chama No Direct!',
    helpUrl: 'https://www.instagram.com/fran.calheira/',
    groups: offerGroups,
  },
  offpremium: {
    store: 'Off Premium',
    highlight: '10% OFF',
    accent: '#6E1423',
    accentText: '#ffffff',
    eyebrow: 'Código de vendedora',
    code: '7C2336',
    intro: 'Basta adicionar o código na mochila e aproveitar.',
    ctaLabel: 'Copiei o código, ir para a loja',
    // URL limpa: a versão em produção tinha um `gclid` de outro clique de
    // anúncio hardcoded, poluindo a atribuição do Google Ads. Ver spec.
    storeUrl: 'https://www.offpremium.com.br/',
    photo: 'azul-celular',
    benefits: [
      {
        title: '10% OFF',
        description: 'Use o código de vendedora 7C2336 e ganhe 10% de desconto nas suas compras',
      },
    ],
    helpLabel: 'Precisa de Ajuda? Me Chama no Direct!',
    helpUrl: 'https://www.instagram.com/fran.calheira/',
    groups: offerGroups,
  },
  franindica: {
    // Reativada pela dona em 2026-09-20, com o mecanismo trocado: o código
    // FRANINDICA não funciona mais e a parceria passou a ser por link
    // parametrizado do programa Minha C&A (`lcea=` é o id da consultora).
    // Por isso `linkOnly`: esta é a única página do site sem código para
    // copiar — quem monta o herói/SEO tem que ler essa flag, não assumir
    // `page.code`. Se um dia voltar a existir cupom, é só repor `code` e
    // tirar `linkOnly`.
    linkOnly: true,
    store: 'C&A',
    highlight: 'Até 20% OFF na primeira compra',
    accent: '#C31532',
    accentText: '#ffffff',
    eyebrow: 'Link de consultora',
    linkTitle: 'Na C&A não tem cupom: é pelo meu link',
    intro:
      'Clique no botão e sua compra já entra pela minha indicação — sem custo nenhum a mais para você.',
    ctaLabel: 'Ir para a loja pelo meu link',
    storeUrl: 'https://minhacea.cea.com.br/?lcea=NDk1MjZfYmUxMDU2',
    photo: 'tropical-apontando',
    benefits: [
      {
        // Era "NOVOMINHA, 20% acima de R$99". O cupom de primeira compra da C&A
        // hoje é PRIMEIRA, 10% no site e 20% no app (conferido no cea.com.br
        // em 2026-09-19); o mínimo de R$99 não aparece mais.
        // A primeira frase diz de quem é o cupom: o herói afirma que a Fran não
        // tem cupom nesta loja, e sem isso a página se contradizia.
        title: 'Até 20% OFF na primeira compra',
        description:
          'Esse cupom é da própria C&A, não é o meu: PRIMEIRA dá 10% de desconto no site e 20% no app. Vale junto com o meu link. *Não acumula com outras promoções.',
      },
    ],
    helpLabel: 'Tirar uma dúvida no WhatsApp',
    helpUrl: 'https://wa.link/rvdfjr',
    groups: offerGroups,
  },
};

export const dressto = {
  store: 'Dress To',
  highlight: '10% OFF + frete grátis acima de R$ 400',
  accent: '#A85A38',
  accentText: '#ffffff',
  eyebrow: 'Código de vendedora',
  code: '5KP4',
  ctaLabel: 'Copiei o código, ir para a loja',
  photo: 'tropical-corpo',
  benefits: [
    {
      title: 'Frete Grátis',
      description:
        'Usando o código de vendedora 5KP4 no site da Dress to você ganha frete grátis nas compras acima de R$ 400,00',
    },
  ],
  // Os 50% do bazar foram conferidos em dressto.com.br/bazar em 2026-09-19
  // (peças marcadas -50%). É promoção sazonal: reconferir antes de afirmar.
  currentPromo: {
    title: 'BAZAR: 50% OFF',
    description:
      'A promo atual do site da Dress To é: Bazar 50% OFF com código de vendedora 5KP4, + frete grátis (acima de R$400) com o código de vendedora 5KP4. Promo por tempo limitado.',
  },
  specialDiscounts: [
    {
      // O herói só mostra benefits[0]; um desconto novo precisa entrar aqui
      // para aparecer na página.
      title: '10% OFF com o código 5KP4',
      description: 'Use o código de vendedora 5KP4 e ganhe 10% de desconto nas suas compras.',
    },
    {
      // Era "APP15". O cupom de primeira compra anunciado pela Dress To é
      // BEMVINDA15 (conferido na home e no /bazar em 2026-09-19); APP15 não
      // aparece mais em lugar nenhum do site.
      title: 'Primeira compra: BEMVINDA15',
      description:
        'Esta é sua primeira compra? Use o cupom BEMVINDA15 e ganhe 15% de desconto.',
    },
    {
      title: 'Cupom Niver: NIVER15',
      description:
        'É seu mês de aniversário? Você ganhou 15% de desconto. Escolha suas peças e insira o código de vendedora 5KP4 + cupom NIVER15.',
    },
  ],
  cashback: {
    title: '10% de volta na sua próxima compra',
    description: 'Cashback válido por 30 dias.',
    rulesUrl: 'https://dresstohelp.zendesk.com/hc/pt-br/articles/1500004651682-CashBack',
  },
  storeUrl: 'https://www.dressto.com.br/',
  groups: offerGroups,
};

export const lelis = {
  store: 'Le Lis',
  highlight: 'Frete grátis acima de R$ 550',
  accent: '#1F3D2E',
  accentText: '#ffffff',
  eyebrow: 'Cupom exclusivo',
  headline: 'A hora de comprar sua nova coleção, finalmente chegou.',
  code: 'FRANNOCLOSET',
  ctaLabel: 'Copiei o código, ir para a loja',
  storeUrl: 'https://www.lelis.com.br/listas/workwear',
  photo: 'verde-mesa',
  benefits: [
    { title: 'Frete grátis', description: 'Em compras acima de 550 reais, usando o cupom da Fran' },
  ],
  note: 'Frete grátis acima de 550 reais com o cupom acima! Copie o código, clique no botão acima e aproveite!',
  groups: offerGroups,
  tagline:
    'As melhores marcas com os melhores preços você encontra aqui! Aproveite meu desconto exclusivo e adquira hoje mesmo seu mais novo look!',
};
