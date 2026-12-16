/* Dados de exemplo do modo demonstração. Nada aqui é real: lojas, cupons, links e fotos são fictícios
   e servem só para mostrar o site funcionando antes de ligar o banco de dados. */
window.VITRINE_DEMO = () => {
  const PECAS = {
    vestido: '<path d="M38 8h24l-4 16 18 68H24l18-68z"/>',
    jaqueta: '<path d="M34 10l16 8 16-8 22 14-8 22-8-4v54H28V42l-8 4-8-22z"/><path d="M50 18v78"/>',
    bolsa: '<path d="M20 40h60l-6 52H26z"/><path d="M36 40c0-18 28-18 28 0"/>',
    sandalia: '<path d="M12 66c18 0 40-2 56-10l16 6v10H12z"/><path d="M30 64c2-14 14-22 24-18M60 56l8-24"/>',
    oculos: '<circle cx="30" cy="54" r="16"/><circle cx="70" cy="54" r="16"/><path d="M46 52c3-4 5-4 8 0"/>',
    camisa: '<path d="M36 12h28l26 16-10 18-10-6v54H30V40l-10 6-10-18z"/>',
    saia: '<path d="M32 18h36l16 70H16z"/><path d="M32 28h36"/>',
    calca: '<path d="M28 8h44l6 86H56l-6-56-6 56H22z"/>'
  };
  const TONS = [["#F3EADF", "#E2D2BC", "#A8865F"], ["#EFE3DA", "#DDBFB0", "#9C6B58"], ["#E9ECE4", "#C9D2BF", "#6F7F62"], ["#EDE7EF", "#D2C3D6", "#7D6585"], ["#E6ECEF", "#BFCFD8", "#56707F"], ["#F4EBD9", "#E6CF9F", "#A07C2E"]];
  /* Foto de mentira: fundo em degradê com o desenho da peça */
  const foto = (peca, tom = 0, larg = 600, alt = 800) => {
    const [a, b, c] = TONS[tom % TONS.length];
    const s = Math.min(larg, alt) * 0.0052, x = (larg - 100 * s) / 2, y = (alt - 100 * s) / 2;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${larg} ${alt}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="${larg}" height="${alt}" fill="url(#g)"/><g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${c}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" opacity=".8">${PECAS[peca] || PECAS.camisa}</g></svg>`;
    return "data:image/svg+xml," + encodeURIComponent(svg);
  };
  const dia = n => new Date(Date.now() - n * 86400000).toISOString();
  const ddmm = n => { const d = new Date(Date.now() - n * 86400000); return String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0"); };
  const link = "https://example.com/produto";
  let np = 0;
  const prod = (nome, peca, cat, loja, preco, tom, extra = {}) => ({ nome, link: `${link}/${++np}`, foto: foto(peca, tom), cat, loja, preco, ...extra });

  const LOJAS = ["Ateliê Lume", "Casa Maré", "Studio Nord", "Brisa"];
  const vitrine = (id, secao, titulo, tipo, loja, dias, peca, tom, produtos, extra = {}) => ({
    id, secao, titulo, tipo, loja, capa: foto(peca, tom, 800, 1000), reels: "", post: "", destaque: false, visivel: true, ordem: dias,
    publicado_em: dia(dias).slice(0, 10), criado_em: dia(dias), cupons: [], produtos, ...extra
  });

  return {
    perfil: [{ id: 1, nome: "Fran Calheira", iniciais: "FC", foto_url: "assets/perfil.jpg", arroba: "@fran.calheira", bio: "Eu provo as tendências pra você não comprar errado.\nLooks que valorizam corpo real.", instagram: "https://www.instagram.com/fran.calheira/", tiktok: "https://www.tiktok.com/@fran.calheira", youtube: "https://www.youtube.com/@fran.calheira", reels: [] }],
    config: [{ id: 1, frete_envio: 29.9, origem_texto: "Rio de Janeiro", origem_cep: "20040002", retirada_ativa: true, retirada_texto: "Combine a retirada pelo Instagram",
      frete_tabela: [{ uf: "RJ", valor: 18.9, prazo: "2 dias úteis" }, { uf: "SP MG ES", valor: 24.9, prazo: "3 dias úteis" }, { uf: "PR SC RS", valor: 32.9, prazo: "4 dias úteis" }],
      aba_rotulo: "Looks", sugestoes: ["Vestido", "Bolsa", "Sandália", "Calça", "Camisa", "Saia", "Óculos", "Jaqueta"] }],
    grupos: [
      { id: "lives", titulo: "Lives", descricao: "Todas as lives, separadas por loja", etiqueta: "Live", singular: "live", plural: "lives", ordem: 1 },
      { id: "provadores", titulo: "Provadores", descricao: "Os looks no provador, separados por loja", etiqueta: "Provador", singular: "vitrine", plural: "vitrines", ordem: 2 }
    ],
    secoes: [
      { id: "looks-reels", titulo: "Reels", descricao: "Os looks dos meus Reels, com todos os links", instagram: "", capa: "", ordem: 1, visivel: true, destaque: true, fora_dos_posts: false, grupo: "", marca: "" },
      { id: "live-lume", titulo: "Live Ateliê Lume", descricao: "", instagram: "", capa: "", ordem: 2, visivel: true, destaque: false, fora_dos_posts: false, grupo: "lives", marca: "Ateliê Lume" },
      { id: "live-mare", titulo: "Live Casa Maré", descricao: "", instagram: "", capa: "", ordem: 3, visivel: true, destaque: false, fora_dos_posts: false, grupo: "lives", marca: "Casa Maré" },
      { id: "provador-nord", titulo: "Provador Studio Nord", descricao: "", instagram: "", capa: "", ordem: 4, visivel: true, destaque: false, fora_dos_posts: false, grupo: "provadores", marca: "Studio Nord" },
      { id: "achadinhos", titulo: "Achadinhos", descricao: "Promoções e achadinhos que eu encontrei", instagram: "", capa: "", ordem: 5, visivel: true, destaque: false, fora_dos_posts: false, grupo: "", marca: "" },
      { id: "viagem", titulo: "Achei na viagem", descricao: "Meus achados das compras de viagem", instagram: "", capa: "", ordem: 6, visivel: true, destaque: false, fora_dos_posts: true, grupo: "", marca: "" },
      { id: "desapega", titulo: "Desapego", descricao: "Peças minhas à venda", instagram: "", capa: "", ordem: 7, visivel: true, destaque: false, fora_dos_posts: false, grupo: "", marca: "" }
    ],
    vitrines: [
      vitrine("reels-1", "looks-reels", "Reels " + ddmm(1), "Reels", "Ateliê Lume", 1, "vestido", 0, [
        prod("Vestido midi de linho com fenda", "vestido", "Roupas", "Ateliê Lume", 289.9, 0),
        prod("Camisa branca oversized", "camisa", "Roupas", "Ateliê Lume", 159.9, 4),
        prod("Sandália de tiras caramelo", "sandalia", "Calçados", "Casa Maré", 199.9, 1),
        prod("Bolsa estruturada de couro", "bolsa", "Acessórios", "Casa Maré", 349.9, 5),
        prod("Saia evasê off-white", "saia", "Roupas", "Ateliê Lume", 179.9, 2),
        prod("Óculos redondo tartaruga", "oculos", "Acessórios", "Brisa", 129.9, 3)
      ], { destaque: true, cupons: [{ loja: "Ateliê Lume", regra: "30% off sem mínimo, somente através dos links", codigo: "" }, { loja: "Casa Maré", regra: "10% off", codigo: "FRAN10" }] }),
      vitrine("reels-2", "looks-reels", "Reels " + ddmm(2), "Reels", "Studio Nord", 2, "jaqueta", 1, [
        prod("Jaqueta de sarja caqui", "jaqueta", "Roupas", "Studio Nord", 319.9, 1),
        prod("Calça pantalona de alfaiataria", "calca", "Roupas", "Studio Nord", 249.9, 4),
        prod("Camisa listrada de algodão", "camisa", "Roupas", "Studio Nord", 149.9, 2)
      ], { cupons: [{ loja: "Studio Nord", regra: "20% off acima de R$ 199", codigo: "FRAN" }] }),
      vitrine("reels-3", "looks-reels", "Reels " + ddmm(4), "Reels", "Brisa", 4, "saia", 2, [
        prod("Saia longa plissada", "saia", "Roupas", "Brisa", 219.9, 2),
        prod("Bolsa tiracolo pequena", "bolsa", "Acessórios", "Brisa", 189.9, 0),
        prod("Sandália rasteira dourada", "sandalia", "Calçados", "Brisa", 139.9, 5),
        prod("Vestido curto de alça", "vestido", "Roupas", "Brisa", 199.9, 3)
      ]),
      vitrine("reels-4", "looks-reels", "Reels " + ddmm(6), "Reels", "Casa Maré", 6, "bolsa", 5, [
        prod("Bolsa de palha com alça de couro", "bolsa", "Acessórios", "Casa Maré", 259.9, 5),
        prod("Vestido chemise azul", "vestido", "Roupas", "Casa Maré", 279.9, 4)
      ]),
      vitrine("live-lume-1", "live-lume", "Live " + ddmm(3), "Live", "Ateliê Lume", 3, "vestido", 3, [
        prod("Vestido longo estampado", "vestido", "Roupas", "Ateliê Lume", 329.9, 3),
        prod("Calça wide leg de linho", "calca", "Roupas", "Ateliê Lume", 229.9, 0),
        prod("Camisa de seda", "camisa", "Roupas", "Ateliê Lume", 269.9, 1)
      ]),
      vitrine("live-mare-1", "live-mare", "Live " + ddmm(5), "Live", "Casa Maré", 5, "sandalia", 4, [
        prod("Sandália de salto bloco", "sandalia", "Calçados", "Casa Maré", 229.9, 4),
        prod("Bolsa baú caramelo", "bolsa", "Acessórios", "Casa Maré", 399.9, 1)
      ]),
      vitrine("provador-nord-1", "provador-nord", "Provador " + ddmm(7), "Provador", "Studio Nord", 7, "camisa", 2, [
        prod("Camisa de linho areia", "camisa", "Roupas", "Studio Nord", 189.9, 0),
        prod("Saia midi de sarja", "saia", "Roupas", "Studio Nord", 169.9, 2),
        prod("Jaqueta jeans clara", "jaqueta", "Roupas", "Studio Nord", 299.9, 4)
      ]),
      vitrine("achadinhos-1", "achadinhos", "Achados da semana", "Achados", "Várias lojas", 8, "oculos", 3, [
        prod("Óculos gatinho preto", "oculos", "Acessórios", "Brisa", 99.9, 3),
        prod("Calça jeans reta", "calca", "Roupas", "Studio Nord", 199.9, 4, { nota: "Veste bem, pegue seu tamanho" }),
        prod("Sandália papete", "sandalia", "Calçados", "Casa Maré", 149.9, 1)
      ]),
      vitrine("viagem-1", "viagem", "Outlet", "Achados", "Várias lojas", 20, "jaqueta", 5, [
        prod("Jaqueta corta-vento", "jaqueta", "Roupas", "", 0, 5, { botao: "Ver produto" }),
        prod("Bolsa de viagem", "bolsa", "Acessórios", "", 0, 2)
      ])
    ],
    cupons_lojas: [
      { id: "c1", loja: LOJAS[0], codigo: "", regra: "30% off sem mínimo, somente através dos links", link: "https://example.com/lume", logo_url: "", dominio: "", ordem: 1, ativo: true },
      { id: "c2", loja: LOJAS[1], codigo: "FRAN10", regra: "10% off", link: "https://example.com/mare", logo_url: "", dominio: "", ordem: 2, ativo: true },
      { id: "c3", loja: LOJAS[2], codigo: "FRAN", regra: "20% off acima de R$ 199", link: "https://example.com/nord", logo_url: "", dominio: "", ordem: 3, ativo: true },
      { id: "c4", loja: LOJAS[3], codigo: "FRAN", regra: "Cupom de desconto", link: "https://example.com/brisa", logo_url: "", dominio: "", ordem: 4, ativo: true },
      { id: "c5", loja: "Ateliê Lume (loja física)", codigo: "FRANLOJA", regra: "15% off sem mínimo", link: "", logo_url: "", dominio: "", ordem: 5, ativo: true }
    ],
    desapega_pecas: [
      { id: "p1", nome: "Vestido midi floral", descricao: "Usado duas vezes, sem marcas de uso.", preco: 120, tamanho: "M", estado: "Seminovo", medidas: "Busto 92 cm · Comprimento 110 cm", foto_url: foto("vestido", 3), fotos: [foto("vestido", 3), foto("vestido", 1), foto("vestido", 4)], status: "disponivel", reservado_ate: null, ordem: 1, criado_em: dia(2) },
      { id: "p2", nome: "Bolsa de couro caramelo", descricao: "Couro legítimo, pequenos sinais de uso na alça.", preco: 260, tamanho: "", estado: "Usado, em bom estado", medidas: "28 × 20 × 10 cm", foto_url: foto("bolsa", 1), fotos: [foto("bolsa", 1), foto("bolsa", 5)], status: "disponivel", reservado_ate: null, ordem: 2, criado_em: dia(3) },
      { id: "p3", nome: "Jaqueta de sarja", descricao: "", preco: 150, tamanho: "P", estado: "Seminovo", medidas: "", foto_url: foto("jaqueta", 2), fotos: [foto("jaqueta", 2)], status: "vendido", reservado_ate: null, ordem: 3, criado_em: dia(9) }
    ],
    pedidos: [], cliques: [], visitas: []
  };
};
