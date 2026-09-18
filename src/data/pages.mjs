// src/data/pages.mjs

// Os mesmos dois grupos valem para todas as páginas do site — cada uma soma
// os dois ao invés de mostrar só um.
// Ficam numa constante só porque estavam copiados página a página e os rótulos
// já tinham divergido em três versões diferentes para o mesmo link.
const offerGroups = [
  {
    label: 'Grupo Farm / Dress to',
    url: 'https://chat.whatsapp.com/JLxFeaU97639eQMo7tb9qk?s=cl&p=i&mlu=2',
  },
  {
    label: 'Grupo Renner / RCHLO / C&A',
    url: 'https://chat.whatsapp.com/DypCI516GQh92YMIlphNNH?s=cl&p=i&mlu=4&ilr=4',
  },
];

export const heroPages = {
  home: {
    title: 'Cupons da Fran | Farm',
    store: 'Farm',
    accent: '#D4E000',
    accentText: 'var(--ink)',
    eyebrow: 'Código de vendedora',
    code: '7B1313',
    intro:
      'Copie o código, clique no botão e aproveite descontos exclusivos nas suas compras.',
    ctaLabel: 'Copiei o código, ir para a loja',
    storeUrl: 'https://www.farmrio.com.br/?utm_campaign=7b1313',
    instagramUrl: 'https://www.instagram.com/fran.calheira',
    whatsappUrl: 'https://chat.whatsapp.com/IiPRxjAbb8M2lzIpyOXAFy',
    groups: offerGroups,
  },
  live: {
    title: 'Cupons da Fran | Live',
    store: 'Live',
    accent: '#A08B7C',
    accentText: 'var(--ink)',
    eyebrow: 'Código de vendedora',
    code: 'FRANCALHEIRA',
    intro:
      'Copie o código, clique no botão e aproveite descontos exclusivos nas suas compras.',
    ctaLabel: 'Copiei o código, ir para a loja',
    storeUrl: 'https://www.liveoficial.com.br/',
    instagramUrl: 'https://www.instagram.com/fran.calheira',
    whatsappUrl: 'https://linktr.ee/FranNaFarm',
    groups: offerGroups,
  },
};

export const couponCardPages = {
  riachuelo: {
    title: 'Cupons da Fran | Riachuelo',
    store: 'Riachuelo',
    accent: '#00A651',
    accentText: 'var(--ink)',
    eyebrow: 'Cupom de desconto',
    codeLabel: 'Seu cupom',
    code: 'FRANCALHEIRA',
    ctaLabel: 'Retirar cupom na loja',
    storeUrl: 'https://tidd.ly/47QfG1s',
    photo: 'verde-telefone',
    whatsappUrl: 'https://chat.whatsapp.com/DypCI516GQh92YMIlphNNH?s=cl&p=i&mlu=4&ilr=4',
    instagramUrl: 'https://www.instagram.com/fran.calheira',
    groups: offerGroups,
  },
  renner: {
    title: 'Cupons da Fran | Renner',
    store: 'Renner',
    accent: '#B30931',
    accentText: '#ffffff',
    eyebrow: 'Cupom de desconto',
    codeLabel: 'Seu cupom',
    code: 'FRANCALHEIRA',
    ctaLabel: 'Retirar cupom na loja',
    storeUrl: 'https://tidd.ly/4fUB3DA',
    photo: 'tropical-corpo',
    whatsappUrl: 'https://chat.whatsapp.com/DypCI516GQh92YMIlphNNH?s=cl&p=i&mlu=4&ilr=4',
    instagramUrl: 'https://www.instagram.com/fran.calheira',
    groups: offerGroups,
  },
};

export const voucherPages = {
  voucherzzmall: {
    title: 'Cupons da Fran | ZZ Mall',
    store: 'ZZ Mall',
    accent: '#3D2B1F',
    accentText: '#ffffff',
    eyebrow: 'Voucher de vendedora',
    code: 'ZZCUPOM4452',
    ctaLabel: 'Copiei o código, ir para a loja',
    storeUrl: 'https://zzmall.com.br/?influ=cupomdafran',
    photo: 'branco-sentada',
    whatsappLabel: 'Acesse o Grupo Vip',
    whatsappUrl: 'https://chat.whatsapp.com/LMWfUAHeqOPGu49uqyXH50',
    groups: offerGroups,
  },
};

export const sellerCodePages = {
  'oh-boy': {
    title: 'Cupons da Fran | Oh Boy',
    store: 'Oh Boy',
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
          'Use o código de vendedora: BG37 e tenha o Frete Grátis em compras acima de R$280,00',
      },
      {
        title: '10% de Cashback',
        description:
          'Pague com AME e tenha 10% de CashBack do valor total das suas compras',
      },
    ],
    helpLabel: 'Precisa de Ajuda? Clique Aqui!',
    helpUrl: 'https://wa.link/ymk973',
    groups: offerGroups,
  },
  mariafilo: {
    title: 'Cupons da Fran | Maria Filó',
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
    title: 'Cupons da Fran | Animale',
    store: 'Animale',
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
        title: 'Frete Grátis',
        description: 'Use o código da vendedora e tenha frete grátis em qualquer compra',
      },
    ],
    helpLabel: 'Quero Conseguir uma Oferta Especial',
    helpUrl: 'https://www.instagram.com/fran.calheira',
    groups: offerGroups,
  },
  fabula: {
    title: 'Cupons da Fran | Fábula',
    store: 'Fábula',
    accent: '#6EC1E4',
    accentText: 'var(--ink)',
    eyebrow: 'Código de vendedora',
    code: '7B1313',
    intro: 'Basta adicionar o código na mochila e aproveitar.',
    ctaLabel: 'Copiei o código, ir para a loja',
    storeUrl: 'https://www.afabula.com.br/?utm_campaign=7b1313',
    photo: 'azul-animada',
    helpLabel: 'Precisa de ajuda? Chama No Direct!',
    helpUrl: 'https://www.instagram.com/fran.calheira/',
    groups: offerGroups,
  },
  offpremium: {
    title: 'Cupons da Fran | Off Premium',
    store: 'Off Premium',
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
    helpLabel: 'Precisa de Ajuda? Me Chama no Direct!',
    helpUrl: 'https://www.instagram.com/fran.calheira/',
    groups: offerGroups,
  },
  franindica: {
    title: 'Cupons da Fran | C&A',
    store: 'C&A',
    accent: '#C31532',
    accentText: '#ffffff',
    eyebrow: 'Código do consultor',
    code: 'FRANINDICA',
    intro: 'Basta adicionar o código na sacola e aproveitar 10% OFF.',
    ctaLabel: 'Copiei o código, ir para a loja',
    storeUrl: 'https://www.cea.com.br/',
    photo: 'tropical-apontando',
    benefits: [
      {
        title: '20% OFF na primeira compra',
        description:
          'Use o cupom: NOVOMINHA e tenha 20% de desconto adicional na sua primeira compra acima de 99,00. *Válido para vestuário e calçados',
      },
    ],
    helpLabel: 'Precisa de Ajuda? Clique Aqui!',
    helpUrl: 'https://wa.link/rvdfjr',
    groups: offerGroups,
  },
};

// Conteúdo replicado tal como está no ar hoje. A promoção "Bazar 50% OFF"
// pode estar desatualizada — revisar com o usuário na fase de melhorias
// (fora de escopo desta migração, ver spec).
export const dressto = {
  title: 'Cupons da Fran | Dress To',
  store: 'Dress To',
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
        'Usando o código de vendedora 5KP4 no site da Dress to você ganha frete grátis nas compras acima de R$ 500,00',
    },
  ],
  currentPromo: {
    title: 'BAZAR: 50% OFF',
    description:
      'A promo atual do site da Dress To é: Bazar 50% OFF com código de vendedora 5KP4, + frete grátis (acima de R$500) com o código de vendedora 5KP4. Promo por tempo limitado.',
  },
  specialDiscounts: [
    {
      title: 'Cupom no App: APP15',
      description:
        'Esta é sua primeira compra? Maravilha! Então você terá 15% de desconto. Baixe o App Dress To e receba todas as novidades.',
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
  title: 'Cupons da Fran | Le Lis',
  store: 'Le Lis',
  accent: '#1F3D2E',
  accentText: '#ffffff',
  eyebrow: 'Cupom exclusivo',
  headline: 'A hora de comprar sua nova coleção, finalmente chegou.',
  code: 'FRANNOCLOSET',
  ctaLabel: 'Copiei o código, ir para a loja',
  storeUrl: 'https://www.lelis.com.br/listas/workwear',
  photo: 'verde-mesa',
  note: 'Frete grátis acima de 550 reais com o cupom acima! Copie o código, clique no botão acima e aproveite!',
  vipLabel: 'Faça Parte do Nosso Grupo VIP',
  vipUrl: 'https://chat.whatsapp.com/E4hwck6rXcyJsoE9wXzif0',
  groups: offerGroups,
  tagline:
    'As melhores marcas com os melhores preços você encontra aqui! Aproveite meu desconto exclusivo e adquira hoje mesmo seu mais novo look!',
};
