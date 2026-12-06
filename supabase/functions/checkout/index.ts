// POST { peca_id, nome, email, telefone, entrega, cep, endereco, numero, complemento, bairro, cidade, uf }
// Reserva a peça, cria o pedido e devolve { url, pedido } com o link de pagamento do PagBank.
// Os valores (peça e frete) são sempre calculados aqui no servidor, nunca vêm do navegador.
import { calcularFrete, cors, ErroCliente, json, servico } from "../_shared/comum.ts";

const txt = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const centavos = (v: number) => Math.round(v * 100);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ mensagem: "Use POST." }, 405);

  const sb = servico();
  let pecaId = "", pedidoId = "";
  // Se algo falhar depois da reserva, devolve a peça para a venda
  const desfazer = async () => {
    if (pedidoId) await sb.from("pedidos").update({ status: "cancelado" }).eq("id", pedidoId);
    if (pecaId) await sb.from("desapega_pecas").update({ status: "disponivel", reservado_ate: null }).eq("id", pecaId).eq("status", "reservado");
  };

  try {
    const token = Deno.env.get("PAGBANK_TOKEN"), site = (Deno.env.get("SITE_URL") ?? "").replace(/\/+$/, "");
    if (!token || !site) { console.error("Faltam PAGBANK_TOKEN ou SITE_URL"); return json({ mensagem: "A loja ainda não está pronta para receber pagamentos." }, 503); }

    const b = await req.json().catch(() => ({}));
    const d = {
      peca_id: txt(b.peca_id, 80), nome: txt(b.nome, 120), email: txt(b.email, 160).toLowerCase(), telefone: txt(b.telefone, 30),
      entrega: b.entrega === "retirada" ? "retirada" : "envio",
      cep: txt(b.cep, 9).replace(/\D/g, ""), endereco: txt(b.endereco, 160), numero: txt(b.numero, 20), complemento: txt(b.complemento, 60),
      bairro: txt(b.bairro, 60), cidade: txt(b.cidade, 90), uf: txt(b.uf, 2).toUpperCase(),
    };
    if (!d.peca_id) throw new ErroCliente("Peça não informada.");
    if (!d.nome.includes(" ")) throw new ErroCliente("Informe seu nome e sobrenome.");
    if (!/^\S+@\S+\.\S+$/.test(d.email)) throw new ErroCliente("Confira o e-mail informado.");

    const { data: cfg } = await sb.from("config").select("retirada_ativa").eq("id", 1).maybeSingle();
    if (d.entrega === "retirada" && !cfg?.retirada_ativa) throw new ErroCliente("A retirada não está disponível.");
    if (d.entrega === "envio" && (d.cep.length !== 8 || !d.endereco || !d.numero || !d.cidade || d.uf.length !== 2)) throw new ErroCliente("Preencha o endereço completo.");

    const { data: antes } = await sb.from("desapega_pecas").select("id, nome, preco").eq("id", d.peca_id).maybeSingle();
    if (!antes) throw new ErroCliente("Essa peça não está mais disponível.");
    const preco = Number(antes.preco);
    const frete = d.entrega === "envio" ? (await calcularFrete(sb, d.cep, preco)).valor : 0;

    // Reserva por 35 minutos (o link de pagamento vale 30)
    const { data: reservada, error: eRes } = await sb.rpc("reservar_peca", { p_id: d.peca_id, p_minutos: 35 });
    if (eRes) throw eRes;
    if (!reservada || !reservada.length) return json({ mensagem: "Essa peça acabou de ser reservada por outra pessoa." }, 409);
    pecaId = d.peca_id;

    const { data: pedido, error: ePed } = await sb.from("pedidos").insert({
      peca_id: d.peca_id, peca_nome: antes.nome, nome: d.nome, email: d.email, telefone: d.telefone, entrega: d.entrega,
      cep: d.cep, endereco: d.endereco, numero: d.numero, complemento: d.complemento, bairro: d.bairro, cidade: d.cidade, uf: d.uf,
      valor_peca: preco, frete, total: preco + frete,
    }).select("id").single();
    if (ePed) throw ePed;
    pedidoId = pedido.id;

    const aviso = `${Deno.env.get("SUPABASE_URL")}/functions/v1/pagbank-webhook?t=${encodeURIComponent(Deno.env.get("WEBHOOK_SEGREDO") ?? "")}`;
    const secaoLoja = (Deno.env.get("SECAO_LOJA") ?? "desapega").replace(/^#/, "");
    const exp = new Date(Date.now() + 30 * 60000 - 3 * 3600000).toISOString().slice(0, 19) + "-03:00";
    const telDigitos = d.telefone.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
    const customer: Record<string, unknown> = { name: d.nome, email: d.email };
    if (telDigitos.length === 10 || telDigitos.length === 11) {
      customer.phone = { country: "55", area: telDigitos.slice(0, 2), number: telDigitos.slice(2) };
    }
    const corpo: Record<string, unknown> = {
      reference_id: pedidoId,
      expiration_date: exp,
      customer_modifiable: true,
      customer,
      items: [{ reference_id: d.peca_id.slice(0, 100), name: String(antes.nome).slice(0, 100), quantity: 1, unit_amount: centavos(preco) }],
      payment_methods: [{ type: "CREDIT_CARD" }, { type: "PIX" }],
      redirect_url: `${site}/#compra-ok`,
      return_url: `${site}/#${secaoLoja}`,
      notification_urls: [aviso],
      payment_notification_urls: [aviso],
    };
    if (d.entrega === "envio") {
      corpo.shipping = {
        type: "FIXED", service_type: "SEDEX", amount: centavos(frete), address_modifiable: false,
        address: { street: d.endereco, number: d.numero, ...(d.complemento ? { complement: d.complemento } : {}), locality: d.bairro || d.cidade, city: d.cidade, region_code: d.uf, country: "BRA", postal_code: d.cep },
      };
    }

    const base = Deno.env.get("PAGBANK_URL") ?? "https://api.pagseguro.com";
    const r = await fetch(`${base}/checkouts`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(corpo) });
    const pb = await r.json().catch(() => ({}));
    const link = Array.isArray(pb.links) ? pb.links.find((l: { rel?: string }) => l.rel === "PAY")?.href : null;
    if (!r.ok || !link) {
      console.error("PagBank recusou o checkout:", r.status, JSON.stringify(pb).slice(0, 800));
      await desfazer();
      return json({ mensagem: "Não foi possível abrir o pagamento. Tente de novo em instantes." }, 502);
    }
    await sb.from("pedidos").update({ pagbank_checkout: String(pb.id ?? "") }).eq("id", pedidoId);
    return json({ url: link, pedido: pedidoId });
  } catch (e) {
    await desfazer().catch(() => {});
    if (e instanceof ErroCliente) return json({ mensagem: e.message }, 400);
    console.error(e);
    return json({ mensagem: "Não foi possível abrir o pagamento. Tente de novo." }, 500);
  }
});
