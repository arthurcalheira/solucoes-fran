// POST { url } -> { titulo, foto, preco, loja }
// Abre o link de um produto (seguindo os redirecionamentos de afiliado) e devolve nome, foto e preço.
// Só quem administra o site pode usar: exige login e e-mail na tabela admins.
import { createClient } from "npm:@supabase/supabase-js@2";
import { enderecoPermitido, extrair, extrairRedirecionamentoHtml } from "./extrair.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { ...cors, "Content-Type": "application/json" } });
const NAVEGADOR = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36";
const LIMITE = 2_500_000; // lê no máximo 2,5 MB da página

async function ehAdmin(req: Request): Promise<boolean> {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return false;
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data, error } = await sb.auth.getUser(token);
  const email = data?.user?.email;
  if (error || !email) return false;
  const { data: linha } = await sb.from("admins").select("email").ilike("email", email).maybeSingle();
  return !!linha;
}

/** Segue os redirecionamentos (HTTP e HTML/JS) um a um, guardando cookies por domínio e conferindo cada endereço */
async function abrir(endereco: string): Promise<{ html: string; final: string }> {
  let atual = endereco;
  const cookiesPorHost = new Map<string, Map<string, string>>();
  const salvarCookies = (host: string, headers: Headers) => {
    const lista = typeof headers.getSetCookie === "function" ? headers.getSetCookie() : (headers.get("set-cookie") ? [headers.get("set-cookie")!] : []);
    if (!lista.length) return;
    let mapa = cookiesPorHost.get(host);
    if (!mapa) { mapa = new Map(); cookiesPorHost.set(host, mapa); }
    for (const c of lista) {
      const par = c.split(";")[0]?.trim();
      const idx = par?.indexOf("=") ?? -1;
      if (idx > 0) mapa.set(par.slice(0, idx).trim(), par.slice(idx + 1).trim());
    }
  };
  const lerCookie = (host: string) => {
    const mapa = cookiesPorHost.get(host);
    return mapa && mapa.size ? [...mapa.entries()].map(([k, v]) => `${k}=${v}`).join("; ") : "";
  };

  for (let salto = 0; salto < 12; salto++) {
    if (!enderecoPermitido(atual)) throw new Error("Endereço não permitido.");
    const host = new URL(atual).hostname.toLowerCase();
    const cookie = lerCookie(host);
    const headers: Record<string, string> = {
      "User-Agent": NAVEGADOR,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
      "Upgrade-Insecure-Requests": "1",
      "Sec-Fetch-Dest": "document",
      "Sec-Fetch-Mode": "navigate",
      "Sec-Fetch-Site": "none",
    };
    if (cookie) headers.Cookie = cookie;

    const r = await fetch(atual, { redirect: "manual", signal: AbortSignal.timeout(12000), headers });
    salvarCookies(host, r.headers);

    if (r.status >= 300 && r.status < 400) {
      const destino = r.headers.get("location");
      await r.body?.cancel();
      if (!destino) throw new Error("Redirecionamento sem destino.");
      atual = new URL(destino, atual).toString();
      continue;
    }
    if (!r.ok) throw new Error(`A loja respondeu ${r.status}.`);
    const ct = (r.headers.get("content-type") ?? "").toLowerCase();
    if (ct && !ct.includes("html") && !ct.includes("xhtml")) throw new Error("O link não leva a uma página.");
    const leitor = r.body!.getReader(), partes: Uint8Array[] = [];
    let total = 0;
    while (total < LIMITE) {
      const { done, value } = await leitor.read();
      if (done) break;
      const restante = LIMITE - total;
      const pedaco = value.length > restante ? value.subarray(0, restante) : value;
      partes.push(pedaco);
      total += pedaco.length;
    }
    await leitor.cancel().catch(() => {});
    const tudo = new Uint8Array(total);
    let pos = 0;
    for (const p of partes) { tudo.set(p, pos); pos += p.length; }
    const html = new TextDecoder().decode(tudo);

    const prox = extrairRedirecionamentoHtml(html, atual);
    if (prox && prox !== atual) { atual = prox; continue; }
    return { html, final: atual };
  }
  throw new Error("Redirecionamentos demais.");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ erro: "Use POST." }, 405);
  try {
    if (!(await ehAdmin(req))) return json({ erro: "Entre no painel para usar esta função." }, 401);
    const { url } = await req.json().catch(() => ({}));
    if (typeof url !== "string" || !enderecoPermitido(url)) return json({ erro: "Informe um link válido (http:// ou https://)." }, 400);
    const { html, final } = await abrir(url);
    return json(extrair(html, final));
  } catch (e) {
    console.error(e);
    return json({ erro: e instanceof Error ? e.message : "Não foi possível ler a página do produto." }, 502);
  }
});
