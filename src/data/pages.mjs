// src/data/pages.mjs

export const heroPages = {
  home: {
    title: 'Cupons da Fran | Farm',
    code: '7B1313',
    storeUrl: 'https://www.farmrio.com.br/?utm_campaign=7b1313',
    instagramUrl: 'https://www.instagram.com/fran.calheira',
    whatsappUrl: 'https://chat.whatsapp.com/IiPRxjAbb8M2lzIpyOXAFy',
  },
  live: {
    title: 'Cupons da Fran | Live',
    code: 'FRANCALHEIRA',
    storeUrl: 'https://www.liveoficial.com.br/',
    instagramUrl: 'https://www.instagram.com/fran.calheira',
    whatsappUrl: 'https://linktr.ee/FranNaFarm',
  },
};

export const couponCardPages = {
  riachuelo: {
    title: 'Cupons da Fran | Riachuelo',
    store: 'RIACHUELO',
    coupon: 'FRANCALHEIRA',
    redeemUrl: 'https://tidd.ly/47QfG1s',
    whatsappUrl: 'https://chat.whatsapp.com/BvwDGxSyny67OV0loLpS9p',
    instagramUrl: 'https://www.instagram.com/fran.calheira',
  },
  renner: {
    title: 'Cupons da Fran | Renner',
    store: 'RENNER',
    coupon: 'FRANCALHEIRA',
    redeemUrl: 'https://tidd.ly/4fUB3DA',
    whatsappUrl: 'https://chat.whatsapp.com/BvwDGxSyny67OV0loLpS9p',
    instagramUrl: 'https://www.instagram.com/fran.calheira',
  },
};

export const voucherPages = {
  voucherzzmall: {
    title: 'Cupons da Fran | ZZ Mall',
    eyebrow: 'Voucher de Vendedora',
    code: 'ZZCUPOM4452',
    ctaLabel: 'Copie o Código e Aproveite seu Desconto',
    storeUrl: 'https://zzmall.com.br/?influ=cupomdafran',
    whatsappLabel: 'Acesse o Grupo Vip',
    whatsappUrl: 'https://chat.whatsapp.com/LMWfUAHeqOPGu49uqyXH50',
  },
};

export const sellerCodePages = {
  'oh-boy': {
    title: 'Cupons da Fran | Oh Boy',
    eyebrow: 'Código de Vendedora',
    code: 'BG37',
    intro: 'Basta adicionar o código na mochila e aproveitar',
    ctaLabel: 'Já Copiou o Código? Então Clique Aqui e Acesse a Loja',
    storeUrl: 'https://www.ohboy.com.br/',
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
  },
  mariafilo: {
    title: 'Cupons da Fran | Maria Filô',
    eyebrow: 'Código de Vendedora',
    code: '7C2336',
    intro: 'Basta adicionar o código na mochila e aproveitar!',
    ctaLabel: 'Já Copiou o Código? Então Clique Aqui e Acesse a Loja',
    // utm_campaign corresponde ao código da Farm/Fábula (7b1313), não ao código
    // de vendedora desta própria página (7C2336) — capturado assim do site no ar;
    // confirmar com a dona do negócio se é intencional antes de alterar.
    storeUrl: 'https://www.mariafilo.com.br/?utm_campaign=7b1313',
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
  },
  animale: {
    title: 'Cupons da Fran | Animale',
    eyebrow: 'Código de Vendedora',
    code: '7C2336',
    intro: 'Basta adicionar o código na mochila e aproveitar!',
    ctaLabel: 'Já Copiou o Código? Então Clique Aqui e Acesse a Loja',
    storeUrl: 'https://www.animale.com.br/?utm_campaign=7c2336',
    benefits: [
      {
        title: 'Frete Grátis',
        description: 'Use o código da vendedora e tenha frete grátis em qualquer compra',
      },
    ],
    helpLabel: 'Quero Conseguir uma Oferta Especial',
    helpUrl: 'https://www.instagram.com/fran.calheira',
    groups: [
      {
        label: 'Grupo Farm / Dress to',
        url: 'https://chat.whatsapp.com/JLxFeaU97639eQMo7tb9qk?s=cl&p=i&mlu=2',
      },
      {
        label: 'Grupo Renner / RCHLO / C&A',
        url: 'https://chat.whatsapp.com/BvwDGxSyny67OV0loLpS9p',
      },
    ],
  },
  fabula: {
    title: 'Cupons da Fran | Fábula',
    eyebrow: 'Código de Vendedora',
    code: '7B1313',
    ctaLabel: 'Já Copiou o Código? Então Clique Aqui e Acesse a Loja',
    storeUrl: 'https://www.afabula.com.br/?utm_campaign=7b1313',
    helpLabel: 'Precisa de ajuda? Chama No Direct!',
    helpUrl: 'https://www.instagram.com/fran.calheira/',
    groups: [
      {
        label: 'Grupo Farm / Dress to',
        url: 'https://chat.whatsapp.com/JLxFeaU97639eQMo7tb9qk?s=cl&p=i&mlu=2',
      },
      {
        label: 'Grupo Renner, Riachuelo e C&A',
        url: 'https://chat.whatsapp.com/BvwDGxSyny67OV0loLpS9p',
      },
    ],
  },
  offpremium: {
    title: 'Cupons da Fran | Off Premium',
    eyebrow: 'Código de Vendedora',
    code: '7C2336',
    intro: 'Basta adicionar o código na mochila e aproveitar!',
    ctaLabel: 'Já Copiou o Código? Então Clique Aqui e Acesse a Loja',
    // URL limpa: a versão em produção tinha um `gclid` de outro clique de
    // anúncio hardcoded, poluindo a atribuição do Google Ads. Ver spec.
    storeUrl: 'https://www.offpremium.com.br/',
    helpLabel: 'Precisa de Ajuda? Me Chama no Direct!',
    helpUrl: 'https://www.instagram.com/fran.calheira/',
    groups: [
      {
        label: 'Grupo Farm / Dress to',
        url: 'https://chat.whatsapp.com/JLxFeaU97639eQMo7tb9qk?s=cl&p=i&mlu=2',
      },
      {
        label: 'Grupo Renner, RCHLO e C&A',
        url: 'https://chat.whatsapp.com/BvwDGxSyny67OV0loLpS9p',
      },
    ],
  },
  franindica: {
    title: 'Cupons da Fran | C&A',
    eyebrow: 'Código do Consultor',
    code: 'FRANINDICA',
    intro: 'Basta adicionar o código na mochila e aproveitar 10% OFF',
    ctaLabel: 'Já Copiou o Código? Então Clique Aqui e Acesse a Loja',
    storeUrl: 'https://www.cea.com.br/',
    benefits: [
      {
        title: '20% OFF na primeira compra',
        description:
          'Use o cupom: NOVOMINHA e tenha 20% de desconto adicional na sua primeira compra acima de 99,00. *Válido para vestuário e calçados',
      },
    ],
    helpLabel: 'Precisa de Ajuda? Clique Aqui!',
    helpUrl: 'https://wa.link/rvdfjr',
  },
};

// Conteúdo replicado tal como está no ar hoje. A promoção "Bazar 50% OFF"
// pode estar desatualizada — revisar com o usuário na fase de melhorias
// (fora de escopo desta migração, ver spec).
export const dressto = {
  title: 'Cupons da Fran | Dress To',
  eyebrow: 'Copie o Código Aqui',
  code: '5KP4',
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
  groups: [
    {
      label: 'Grupo Farm / Dress to',
      url: 'https://chat.whatsapp.com/JLxFeaU97639eQMo7tb9qk?s=cl&p=i&mlu=2',
    },
    {
      label: 'Grupo Renner / RCHLO / C&A',
      url: 'https://chat.whatsapp.com/BvwDGxSyny67OV0loLpS9p',
    },
  ],
};

export const lelis = {
  title: 'Cupons da Fran | Le Lis',
  headline: 'A hora de comprar sua nova coleção, finalmente chegou!',
  code: 'FRANNOCLOSET',
  ctaLabel: 'Clique Aqui e Acesse a Loja',
  storeUrl: 'https://www.lelis.com.br/listas/workwear',
  note: 'Frete grátis acima de 550 reais com o cupom acima! Copie o código, clique no botão abaixo e aproveite!',
  vipLabel: 'Faça Parte do Nosso Grupo VIP',
  vipUrl: 'https://chat.whatsapp.com/E4hwck6rXcyJsoE9wXzif0',
  tagline:
    'As melhores marcas com os melhores preços você encontra aqui! Aproveite meu desconto exclusivo e adquira hoje mesmo seu mais novo look!',
};
