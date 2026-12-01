// Lê a página de um produto e tira dela nome, foto, preço e loja. Sem dependências, para poder ser testado sozinho.

export type InfoProduto = { titulo: string; foto: string; preco: number | null; loja: string };

const LOJAS: [RegExp, string][] = [
  [/lojasrenner\./, "Renner"], [/riachuelo\./, "Riachuelo"], [/(^|\.)cea\.com/, "C&A"], [/farmrio\./, "Farm"], [/dressto\./, "Dress To"],
  [/liveoficial\./, "Live"], [/animale\./, "Animale"], [/afabula\./, "Fábula"], [/offpremium\./, "Off Premium"], [/lelis\./, "Le Lis"],
  [/zzmall\./, "ZZ Mall"], [/ohboy\./, "Oh Boy"], [/shopee\./, "Shopee"], [/amazon\./, "Amazon"], [/shein\./, "Shein"], [/mercadolivre\./, "Mercado Livre"],
];

const decodificar = (s: string) =>
  s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");

function meta(html: string, nome: string): string {
  const n = nome.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = html.match(new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${n}["'][^>]*?content=["']([^"']*)["']`, "i")) ??
    html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*?(?:property|name|itemprop)=["']${n}["']`, "i"));
  return m ? decodificar(m[1]).trim() : "";
}

/** "179.900000" -> 179.9 ; "1.299,90" -> 1299.9 ; "R$ 89,90" -> 89.9 */
export function numero(v: unknown): number | null {
  let s = String(v ?? "").replace(/[^\d.,]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) && n > 0 && n < 1_000_000 ? Math.round(n * 100) / 100 : null;
}

/** Procura o preço dentro dos blocos de dados estruturados (JSON-LD) da página */
function precoDoJsonLd(html: string): number | null {
  for (const bloco of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const fila: unknown[] = [JSON.parse(bloco[1])];
      for (let i = 0; i < fila.length && i < 400; i++) {
        const o = fila[i] as Record<string, unknown> | unknown[] | null;
        if (!o || typeof o !== "object") continue;
        if (Array.isArray(o)) { fila.push(...o); continue; }
        if (String(o["@type"] ?? "").toLowerCase().includes("offer")) { const p = numero(o.price ?? o.lowPrice); if (p) return p; }
        fila.push(...Object.values(o));
      }
    } catch { /* bloco inválido: segue para o próximo */ }
  }
  return null;
}

/** Foto principal quando a página não traz og:image: dados estruturados, link rel="image_src" ou o padrão de imagens da loja */
function fotoDoCorpo(html: string, host: string): string {
  const rel = html.match(/<link[^>]+rel=["']image_src["'][^>]*href=["']([^"']+)["']/i)?.[1];
  if (rel) return decodificar(rel);
  for (const bloco of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const fila: unknown[] = [JSON.parse(bloco[1])];
      for (let i = 0; i < fila.length && i < 400; i++) {
        const o = fila[i] as Record<string, unknown> | unknown[] | null;
        if (!o || typeof o !== "object") continue;
        if (Array.isArray(o)) { fila.push(...o); continue; }
        if (String(o["@type"] ?? "").toLowerCase() === "product" && o.image) { const im = Array.isArray(o.image) ? o.image[0] : o.image; if (typeof im === "string") return im; if (im && typeof (im as { url?: unknown }).url === "string") return (im as { url: string }).url; }
        fila.push(...Object.values(o));
      }
    } catch { /* segue */ }
  }
  if (/lojasrenner\./.test(host)) return html.match(/(?:https:)?\/\/img\.lojasrenner\.com\.br\/item\/\d+\/large\/\d+\.jpg/)?.[0] ?? "";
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
  titulo = titulo.replace(/\s*[-|–·]\s*[^-|–·]{2,40}$/, (fim) => (/renner|riachuelo|c&a|farm|dress|live|animale|f[aá]bula|premium|le lis|zz|oh boy|shopee|amazon|shein|loja/i.test(fim) || (site && fim.toLowerCase().includes(site.toLowerCase()))) ? "" : fim).trim();

  // Peça esgotada costuma vir sem as marcações de compartilhamento: nesses casos, procura a foto no corpo da página
  let foto = meta(html, "og:image") || meta(html, "og:image:secure_url") || meta(html, "twitter:image") || fotoDoCorpo(html, u.hostname);
  if (foto.startsWith("//")) foto = "https:" + foto;
  else if (foto.startsWith("/")) foto = u.origin + foto;
  if (!/^https:\/\//i.test(foto)) foto = "";

  const preco = numero(meta(html, "og:price:amount")) ?? numero(meta(html, "product:price:amount")) ?? numero(meta(html, "product:sale_price:amount")) ?? precoDoJsonLd(html) ?? numero(meta(html, "price"));
  return { titulo: titulo.slice(0, 200), foto, preco, loja: lojaDoEndereco(u.hostname, site) };
}

/** Só endereços públicos de internet: nada de rede interna, IP direto ou porta diferente */
export function enderecoPermitido(endereco: string): boolean {
  let u: URL;
  try { u = new URL(endereco); } catch { return false; }
  if (u.protocol !== "https:" || u.port || u.username || u.password) return false;
  const h = u.hostname.toLowerCase();
  if (!h.includes(".") || h.endsWith(".local") || h.endsWith(".internal") || h.endsWith(".localhost")) return false;
  if (/^[\d.]+$/.test(h) || h.includes(":") || h.startsWith("[")) return false; // IP v4 ou v6
  return true;
}
