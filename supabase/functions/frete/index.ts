// POST { cep } -> { valor, prazo, cidade, uf }
import { calcularFrete, cors, ErroCliente, json, servico } from "../_shared/comum.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ erro: "Use POST." }, 405);
  try {
    const { cep } = await req.json().catch(() => ({}));
    const f = await calcularFrete(servico(), cep);
    return json({ valor: f.valor, prazo: f.prazo, cidade: f.cidade, uf: f.uf });
  } catch (e) {
    if (e instanceof ErroCliente) return json({ erro: e.message }, 400);
    console.error(e);
    return json({ erro: "Não foi possível calcular o frete agora." }, 500);
  }
});
