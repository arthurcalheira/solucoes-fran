// Recebe os avisos do PagBank e confirma (ou cancela) o pedido.
// Segurança: 1) o endereço leva um segredo (?t=...); 2) o aviso não é aceito de olhos fechados:
// a situação do pagamento é conferida direto na API do PagBank antes de marcar o pedido como pago.
import { json, servico } from "../_shared/comum.ts";

type Cobranca = { status?: string };

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ erro: "Use POST." }, 405);
  const segredo = Deno.env.get("WEBHOOK_SEGREDO") ?? "";
  if (!segredo || new URL(req.url).searchParams.get("t") !== segredo) return json({ erro: "Não autorizado." }, 401);

  const aviso = await req.json().catch(() => null);
  // Avisos de pagamento trazem o pedido do PagBank (ORDE_...) com as cobranças. Outros avisos (situação do checkout) são ignorados.
  const idPagbank = String(aviso?.id ?? "");
  if (!aviso || !idPagbank.startsWith("ORDE_")) return json({ ok: true, ignorado: true });

  const token = Deno.env.get("PAGBANK_TOKEN"), base = Deno.env.get("PAGBANK_URL") ?? "https://api.pagseguro.com";
  const r = await fetch(`${base}/orders/${encodeURIComponent(idPagbank)}`, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } });
  if (!r.ok) { console.error("Não consegui conferir o pedido no PagBank:", r.status); return json({ erro: "Falha ao conferir." }, 502); } // o PagBank tenta de novo
  const ordem = await r.json();
  const pedidoId = String(ordem.reference_id ?? ""), cobrancas: Cobranca[] = Array.isArray(ordem.charges) ? ordem.charges : [];
  if (!pedidoId) return json({ ok: true, ignorado: true });

  const sb = servico();
  const { data: pedido } = await sb.from("pedidos").select("id, peca_id, status").eq("id", pedidoId).maybeSingle();
  if (!pedido) return json({ ok: true, ignorado: true });

  const pago = cobrancas.some((c) => c.status === "PAID");
  const recusado = cobrancas.length > 0 && cobrancas.every((c) => c.status === "DECLINED" || c.status === "CANCELED");

  if (pago && pedido.status === "pendente") {
    let conflito = false;
    if (pedido.peca_id) {
      const { data: vendida } = await sb
        .from("desapega_pecas")
        .update({ status: "vendido", reservado_ate: null })
        .eq("id", pedido.peca_id)
        .neq("status", "vendido")
        .select("id");
      if (!vendida || !vendida.length) conflito = true;
    }
    const atualizacao: Record<string, unknown> = { status: "pago", pago_em: new Date().toISOString(), pagbank_pedido: idPagbank };
    if (conflito) {
      console.error("CONFLITO DE VENDA DUPLICADA: peça já vendida para outro pedido", { pedidoId: pedido.id, pecaId: pedido.peca_id, idPagbank });
      atualizacao.rastreio = "ATENÇÃO: peça já vendida em outro pedido — estornar no PagBank";
    }
    await sb.from("pedidos").update(atualizacao).eq("id", pedido.id);
  } else if (recusado && pedido.status === "pendente") {
    await sb.from("pedidos").update({ status: "cancelado", pagbank_pedido: idPagbank }).eq("id", pedido.id);
    if (pedido.peca_id) await sb.from("desapega_pecas").update({ status: "disponivel", reservado_ate: null }).eq("id", pedido.peca_id).eq("status", "reservado");
  }
  return json({ ok: true });
});
