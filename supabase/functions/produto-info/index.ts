// POST { url } -> { titulo, foto, preco, loja }
// Abre o link de um produto (seguindo os redirecionamentos de afiliado) e devolve nome, foto e preço.
// Só quem administra o site pode usar: exige login e e-mail na tabela admins.
import { createClient } from "npm:@supabase/supabase-js@2";
import { enderecoPermitido, extrair } from "./extrair.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { ...cors, "Content-Type": "application/json" } });
const NAVEGADOR = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
const LIMITE = 1_500_000; // lê no máximo 1,5 MB da página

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

/** Segue os redirecionamentos um a um, conferindo cada endereço antes de abrir */
async function abrir(endereco: string): Promise<{ html: string; final: string }> {
  let atual = endereco;
  for (let salto = 0; salto < 8; salto++) {
    if (!enderecoPermitido(atual)) throw new Error("Endereço não permitido.");
    const r = await fetch(atual, { redirect: "manual", signal: AbortSignal.timeout(12000), headers: { "User-Agent": NAVEGADOR, Accept: "text/html,application/xhtml+xml", "Accept-Language": "pt-BR,pt;q=0.9" } });
    if (r.status >= 300 && r.status < 400) {
      const destino = r.headers.get("location");
      await r.body?.cancel();
      if (!destino) throw new Error("Redirecionamento sem destino.");
      atual = new URL(destino, atual).toString();
      continue;
    }
    if (!r.ok) throw new Error(`A loja respondeu ${r.status}.`);
    if (!(r.headers.get("content-type") ?? "").includes("html")) throw new Error("O link não leva a uma página.");
    const leitor = r.body!.getReader(), partes: Uint8Array[] = [];
    let total = 0;
    while (total < LIMITE) { const { done, value } = await leitor.read(); if (done) break; partes.push(value); total += value.length; }
    await leitor.cancel().catch(() => {});
    const tudo = new Uint8Array(total); let pos = 0;
    for (const p of partes) { tudo.set(p.subarray(0, Math.min(p.length, total - pos)), pos); pos += p.length; if (pos >= total) break; }
    return { html: new TextDecoder().decode(tudo), final: atual };
  }
  throw new Error("Redirecionamentos demais.");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ erro: "Use POST." }, 405);
  try {
    if (!(await ehAdmin(req))) return json({ erro: "Entre no painel para usar esta função." }, 401);
    const { url } = await req.json().catch(() => ({}));
    if (typeof url !== "string" || !enderecoPermitido(url)) return json({ erro: "Informe um link começando com https://" }, 400);
    const { html, final } = await abrir(url);
    return json(extrair(html, final));
  } catch (e) {
    console.error(e);
    return json({ erro: e instanceof Error ? e.message : "Não foi possível ler a página do produto." }, 502);
  }
});
