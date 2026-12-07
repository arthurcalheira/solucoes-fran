// Lê a página de um produto e tira dela nome, foto, preço e loja. Sem dependências, para poder ser testado sozinho.

export type InfoProduto = { titulo: string; foto: string; preco: number | null; loja: string; remarcado: boolean };

const LOJAS: [RegExp, string][] = [
  [/lojasrenner\./, "Renner"], [/riachuelo\./, "Riachuelo"], [/(^|\.)cea\.com/, "C&A"], [/farmrio\./, "Farm"], [/dressto\./, "Dress To"],
  [/liveoficial\./, "Live"], [/animale\./, "Animale"], [/afabula\./, "Fábula"], [/offpremium\./, "Off Premium"], [/lelis\./, "Le Lis"],
  [/zzmall\./, "ZZ Mall"], [/ohboy\./, "Oh Boy"], [/arezzo\./, "Arezzo"], [/schutz\./, "Schutz"], [/zara\./, "Zara"],
  [/amaro\./, "Amaro"], [/shoulder\./, "Shoulder"], [/hering\./, "Hering"], [/marisa\./, "Marisa"], [/dafiti\./, "Dafiti"],
  [/oqvestir\./, "OQVestir"], [/magazineluiza\.|magalu\./, "Magalu"], [/shopee\./, "Shopee"], [/amazon\./, "Amazon"],
  [/shein\./, "Shein"], [/mercadolivre\.|mercadolibre\./, "Mercado Livre"],
];

const decodificar = (s: string) =>
  s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");

function lerAtributo(tag: string, attr: string): string {
  const m = tag.match(new RegExp(`\\b${attr}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>` + "`" + `]+))`, "i"));
  return m ? decodificar(m[1] ?? m[2] ?? m[3] ?? "").trim() : "";
}

function meta(html: string, nome: string): string {
  const alvo = nome.toLowerCase();
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = m[0];
    const chave = (lerAtributo(tag, "property") || lerAtributo(tag, "name") || lerAtributo(tag, "itemprop")).toLowerCase();
    if (chave === alvo) {
      const c = lerAtributo(tag, "content");
      if (c) return c;
    }
  }
  return "";
}

/** "179.900000" -> 179.9 ; "1.299,90" -> 1299.9 ; "1,299.90" -> 1299.9 ; "R$ 89,90" -> 89.9 */
export function numero(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) && v > 0 && v < 1_000_000 ? Math.round(v * 100) / 100 : null;
  let s = String(v ?? "").replace(/[^\d.,]/g, "");
  if (!s) return null;
  const temVirg = s.includes(","), temPonto = s.includes(".");
  if (temVirg && temPonto) {
    // O separador que aparece por último é o decimal
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (temVirg) {
    if (/^\d{1,3}(,\d{3})+$/.test(s)) s = s.replace(/,/g, "");
    else s = s.replace(/,/g, ".");
  }
  const n = Number(s);
  return Number.isFinite(n) && n > 0 && n < 1_000_000 ? Math.round(n * 100) / 100 : null;
}

/** Procura o preço dentro dos blocos de dados estruturados (JSON-LD) da página */
function precoDoJsonLd(html: string): number | null {
  for (const bloco of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const fila: unknown[] = [JSON.parse(bloco[1])];
      for (let i = 0; i < fila.length && i < 600; i++) {
        const o = fila[i] as Record<string, unknown> | unknown[] | null;
        if (!o || typeof o !== "object") continue;
        if (Array.isArray(o)) { fila.push(...o); continue; }
        const tipo = String(o["@type"] ?? "").toLowerCase();
        if (tipo.includes("offer") || tipo.includes("pricespecification")) {
          const p = numero(o.price ?? o.lowPrice ?? o.minPrice);
          if (p) return p;
          if (o.priceSpecification) fila.push(o.priceSpecification);
        }
        fila.push(...Object.values(o));
      }
    } catch { /* bloco inválido: segue para o próximo */ }
  }
  return null;
}

/** Fallback de preço para lojas VTEX / Next.js que colocam o preço em JSON embutido */
function precoDoCorpo(html: string): number | null {
  const padroes = [
    /"(?:sellingPrice|spotPrice|bestPrice|salePrice|lowPrice)"\s*:\s*"?(\d+(?:[.,]\d+)?)"?/i,
    /"price"\s*:\s*"?(\d+\.\d{2})"?/i,
  ];
  for (const re of padroes) {
    const m = html.match(re);
    if (m) {
      let p = numero(m[1]);
      // VTEX costuma guardar sellingPrice/bestPrice em centavos inteiros (ex.: 19990 -> 199.90)
      if (p && !/[.,]/.test(m[1]) && p >= 1000 && /sellingPrice|bestPrice/i.test(m[0])) p = Math.round(p) / 100;
      if (p) return p;
    }
  }
  return null;
}

/** Verifica se a peça já está remarcada (preço "de" maior que o preço atual de venda) */
function detectarRemarcado(html: string, precoAtual: number | null): boolean {
  if (!precoAtual || precoAtual <= 0) return false;
  const origMeta = numero(meta(html, "product:original_price:amount")) ?? numero(meta(html, "og:price:standard_amount"));
  if (origMeta && origMeta > precoAtual * 1.01) return true;

  for (const bloco of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const fila: unknown[] = [JSON.parse(bloco[1])];
      for (let i = 0; i < fila.length && i < 600; i++) {
        const o = fila[i] as Record<string, unknown> | unknown[] | null;
        if (!o || typeof o !== "object") continue;
        if (Array.isArray(o)) { fila.push(...o); continue; }
        const tipo = String(o["@type"] ?? "").toLowerCase();
        if (tipo.includes("pricespecification") && /listprice|strikethrough/i.test(String(o.priceType ?? ""))) {
          const pOrig = numero(o.price);
          if (pOrig && pOrig > precoAtual * 1.01) return true;
        }
        if (tipo.includes("offer") && o.highPrice && o.lowPrice) {
          const hi = numero(o.highPrice), lo = numero(o.lowPrice);
          if (hi && lo && hi > lo * 1.01 && Math.abs(lo - precoAtual) < 1) return true;
        }
        fila.push(...Object.values(o));
      }
    } catch { /* segue */ }
  }

  const reOrig = /"(?:listPrice|oldPrice|originalPrice|priceWithoutDiscount|fullPrice|listPriceFormatted)"\s*:\s*"?([^",}\]]+)"?/gi;
  for (const m of html.matchAll(reOrig)) {
    let pOrig = numero(m[1]);
    if (pOrig && !/[.,]/.test(m[1]) && pOrig >= 1000 && /listPrice/i.test(m[0]) && pOrig > precoAtual * 50) pOrig = Math.round(pOrig) / 100;
    if (pOrig && pOrig > precoAtual * 1.01 && pOrig < precoAtual * 10) return true;
  }
  return false;
}

/** Foto principal quando a página não traz og:image: dados estruturados, link rel="image_src" ou o padrão de imagens da loja */
function fotoDoCorpo(html: string, host: string): string {
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    if (lerAtributo(m[0], "rel").toLowerCase() === "image_src") {
      const href = lerAtributo(m[0], "href");
      if (href) return href;
    }
  }
  for (const bloco of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const fila: unknown[] = [JSON.parse(bloco[1])];
      for (let i = 0; i < fila.length && i < 600; i++) {
        const o = fila[i] as Record<string, unknown> | unknown[] | null;
        if (!o || typeof o !== "object") continue;
        if (Array.isArray(o)) { fila.push(...o); continue; }
        if (String(o["@type"] ?? "").toLowerCase() === "product" && o.image) {
          const im = Array.isArray(o.image) ? o.image[0] : o.image;
          if (typeof im === "string") return im;
          if (im && typeof (im as { url?: unknown }).url === "string") return (im as { url: string }).url;
        }
        fila.push(...Object.values(o));
      }
    } catch { /* segue */ }
  }
  if (/lojasrenner\./.test(host)) return html.match(/(?:https:)?\/\/img\.lojasrenner\.com\.br\/item\/\d+\/(?:large|medium)\/\d+\.(?:jpg|webp)/)?.[0] ?? "";
  return "";
}

/** Detecta redirecionamentos HTML/JS usados por encurtadores e redes de afiliados (meta refresh / window.location) */
export function extrairRedirecionamentoHtml(html: string, baseUrl: string): string {
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    if (lerAtributo(m[0], "http-equiv").toLowerCase() === "refresh") {
      const c = lerAtributo(m[0], "content");
      const u = c.match(/url\s*=\s*['"]?([^'";\s]+)/i)?.[1];
      if (u) { try { return new URL(u, baseUrl).toString(); } catch {} }
    }
  }
  // Apenas para páginas curtas de redirecionamento (evita falsos positivos em scripts de páginas de loja)
  if (html.length < 30_000) {
    const js = html.match(/(?:window\.|top\.|self\.)?location(?:\.href)?\s*=\s*["'](https?:\/\/[^"']+)["']/i) ??
      html.match(/(?:window\.|top\.|self\.)?location\.(?:replace|assign)\(\s*["'](https?:\/\/[^"']+)["']\s*\)/i);
    if (js?.[1]) { try { return new URL(js[1], baseUrl).toString(); } catch {} }
  }
  return "";
}

export function lojaDoEndereco(host: string, nomeDoSite = ""): string {
  const h = host.toLowerCase();
  const achada = LOJAS.find(([r]) => r.test(h));
  return achada ? achada[1] : nomeDoSite.replace(/^lojas\s+/i, "").trim();
}

export function extrair(html: string, enderecoFinal: string): InfoProduto {
  const u = new URL(enderecoFinal);
  const site = meta(html, "og:site_name");
  let titulo = meta(html, "og:title") || decodificar((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").trim());
  // tira o nome da loja do fim do título ("Vestido X - Lojas Renner", "Vestido X | Farm")
  titulo = titulo.replace(/\s*[-|–·]\s*[^-|–·]{2,40}$/, (fim) => (/renner|riachuelo|c&a|farm|dress|live|animale|f[aá]bula|premium|le lis|zz|oh boy|arezzo|schutz|zara|amaro|shopee|amazon|shein|mercado\s*livre|magalu|dafiti|loja/i.test(fim) || (site && fim.toLowerCase().includes(site.toLowerCase()))) ? "" : fim).trim();

  // Peça esgotada costuma vir sem as marcações de compartilhamento: nesses casos, procura a foto no corpo da página
  let foto = meta(html, "og:image") || meta(html, "og:image:secure_url") || meta(html, "twitter:image") || fotoDoCorpo(html, u.hostname);
  if (foto.startsWith("//")) foto = "https:" + foto;
  else if (foto.startsWith("/")) foto = u.origin + foto;
  else if (/^http:\/\//i.test(foto)) foto = foto.replace(/^http:\/\//i, "https://");
  if (!/^https:\/\//i.test(foto)) foto = "";

  const preco = numero(meta(html, "og:price:amount")) ?? numero(meta(html, "product:price:amount")) ?? numero(meta(html, "product:sale_price:amount")) ?? precoDoJsonLd(html) ?? numero(meta(html, "price")) ?? precoDoCorpo(html);
  const remarcado = detectarRemarcado(html, preco);
  return { titulo: titulo.slice(0, 200), foto, preco, loja: lojaDoEndereco(u.hostname, site), remarcado };
}

/** Só endereços públicos de internet: nada de rede interna, IP direto ou porta diferente */
export function enderecoPermitido(endereco: string): boolean {
  let u: URL;
  try { u = new URL(endereco); } catch { return false; }
  if ((u.protocol !== "https:" && u.protocol !== "http:") || u.port || u.username || u.password) return false;
  const h = u.hostname.toLowerCase();
  if (!h.includes(".") || h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || h.endsWith(".localhost")) return false;
  if (/^[\d.]+$/.test(h) || h.includes(":") || h.startsWith("[")) return false; // IP v4 ou v6
  return true;
}
