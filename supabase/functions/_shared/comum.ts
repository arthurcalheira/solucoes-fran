// Funções compartilhadas pelas Edge Functions (frete, checkout e aviso de pagamento).
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
export const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, "Content-Type": "application/json" } });

// Cliente com a chave de serviço: passa por cima das regras de acesso. Só existe no servidor.
export const servico = (): SupabaseClient =>
  createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

export type Frete = { valor: number; prazo: string; cidade: string; uf: string; fonte: "melhor-envio" | "tabela" };
export class ErroCliente extends Error {}

const so8 = (cep: unknown) => String(cep ?? "").replace(/\D/g, "");

/** Calcula o SEDEX para um CEP: cotação no Melhor Envio; se não der, tabela por estado; por fim, frete fixo. */
export async function calcularFrete(sb: SupabaseClient, cepBruto: unknown, valorPeca = 0): Promise<Frete> {
  const cep = so8(cepBruto);
  if (cep.length !== 8) throw new ErroCliente("Digite os 8 números do CEP.");

  const viacep = await fetch(`https://viacep.com.br/ws/${cep}/json/`).then((r) => r.json()).catch(() => null);
  if (!viacep || viacep.erro) throw new ErroCliente("CEP não encontrado. Confira os números.");
  const cidade: string = viacep.localidade ?? "", uf: string = viacep.uf ?? "";

  const { data: cfg } = await sb.from("config").select("*").eq("id", 1).maybeSingle();
  const c = cfg ?? {};

  const token = Deno.env.get("MELHOR_ENVIO_TOKEN"), origem = so8(c.origem_cep);
  if (token && origem.length === 8) {
    try {
      const p = c.pacote ?? {};
      const base = Deno.env.get("MELHOR_ENVIO_URL") ?? "https://melhorenvio.com.br";
      const r = await fetch(`${base}/api/v2/me/shipment/calculate`, {
        method: "POST",
        headers: {
          Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token}`,
          "User-Agent": Deno.env.get("MELHOR_ENVIO_CONTATO") ?? "Vitrine (contato@exemplo.com)",
        },
        body: JSON.stringify({
          from: { postal_code: origem }, to: { postal_code: cep },
          products: [{ id: "peca", width: Number(p.largura) || 25, height: Number(p.altura) || 8, length: Number(p.comprimento) || 30, weight: Number(p.peso) || 0.5, insurance_value: Number(valorPeca.toFixed(2)), quantity: 1 }],
          services: "2", // 2 = SEDEX (Correios)
        }),
      });
      const lista = await r.json();
      const sedex = (Array.isArray(lista) ? lista : [lista]).find((s) => s && Number(s.id) === 2 && !s.error);
      const preco = Number(sedex?.custom_price ?? sedex?.price);
      if (r.ok && preco > 0) {
        const dias = Number(sedex.custom_delivery_time ?? sedex.delivery_time);
        return { valor: preco, prazo: dias ? `${dias} ${dias === 1 ? "dia útil" : "dias úteis"}` : "", cidade, uf, fonte: "melhor-envio" };
      }
      console.error("Melhor Envio sem cotação:", r.status, JSON.stringify(lista).slice(0, 400));
    } catch (e) {
      console.error("Melhor Envio falhou:", e);
    }
  }

  const tabela: { uf?: string; valor?: number | string | null; prazo?: string }[] = Array.isArray(c.frete_tabela) ? c.frete_tabela : [];
  const linha = tabela.find((l) => String(l.uf ?? "").toUpperCase().split(/[\s,;]+/).includes(uf.toUpperCase()));
  const valorLinha = linha && linha.valor !== "" && linha.valor != null ? Number(linha.valor) : NaN;
  if (linha && Number.isFinite(valorLinha) && valorLinha >= 0) return { valor: valorLinha, prazo: linha.prazo ?? "", cidade, uf, fonte: "tabela" };
  const valorFixo = c.frete_envio !== "" && c.frete_envio != null ? Number(c.frete_envio) : NaN;
  if (Number.isFinite(valorFixo) && valorFixo >= 0) return { valor: valorFixo, prazo: "", cidade, uf, fonte: "tabela" };
  throw new ErroCliente("Não foi possível calcular o frete agora. Tente de novo em instantes.");
}
