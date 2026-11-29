/* Painel: edita tudo o que aparece no site. */
(() => {
  "use strict";
  const { CFG, demo, banco, novoId } = window.Vitrine;
  const raiz = document.getElementById("painel");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const brl = v => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const slug = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, "e").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  const dataHora = t => t ? new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
  let abaAtual = "vitrines";

  /* ====================== campos de formulário ======================
     Cada campo é descrito por { k, r (rótulo), t (tipo), m (largura 2 a 12), ajuda, op (opções) }
     Tipos: texto, area, numero, data, sim, select, foto, fotos, lista (uma por linha), linhas (tabela) */
  function campoHTML(d, v, attr = "data-k") {
    const id = "c" + String(Math.random()).slice(2, 9), cls = `cp m${d.m || 12}${d.t === "sim" ? " sim" : ""}`, ajuda = d.ajuda ? `<span class="ajuda">${esc(d.ajuda)}</span>` : "";
    const a = `${attr}="${d.k}" id="${id}"`;
    switch (d.t) {
      case "sim": return `<div class="${cls}"><input type="checkbox" ${a} ${v ? "checked" : ""}><label for="${id}">${esc(d.r)}</label></div>`;
      case "area": return `<div class="${cls}"><label for="${id}">${esc(d.r)}</label><textarea ${a}>${esc(v)}</textarea>${ajuda}</div>`;
      case "lista": return `<div class="${cls}"><label for="${id}">${esc(d.r)}</label><textarea ${a}>${esc((Array.isArray(v) ? v : []).join("\n"))}</textarea>${ajuda}</div>`;
      case "numero": return `<div class="${cls}"><label for="${id}">${esc(d.r)}</label><input type="number" step="${d.passo || "any"}" inputmode="decimal" ${a} value="${esc(v ?? "")}">${ajuda}</div>`;
      case "data": return `<div class="${cls}"><label for="${id}">${esc(d.r)}</label><input type="date" ${a} value="${esc(String(v || "").slice(0, 10))}">${ajuda}</div>`;
      case "select": return `<div class="${cls}"><label for="${id}">${esc(d.r)}</label><select ${a}>${(typeof d.op === "function" ? d.op() : d.op).map(o => { const [val, txt] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(val)}" ${String(val) === String(v ?? "") ? "selected" : ""}>${esc(txt)}</option>`; }).join("")}</select>${ajuda}</div>`;
      case "foto": return `<div class="${cls}"><label for="${id}">${esc(d.r)}</label><div class="foto-l"><img src="${esc(v || "")}" alt=""><input type="text" ${a} value="${esc(v || "")}" placeholder="Cole o endereço da imagem ou envie"><span class="b claro mini sobe">Enviar<input type="file" accept="image/*" data-up="${esc(d.pasta || "geral")}" aria-label="Enviar foto"></span></div>${ajuda}</div>`;
      case "fotos": return `<div class="${cls}"><span class="rotulo">${esc(d.r)}</span><div class="fotos" data-fotos="${d.k}">${(Array.isArray(v) ? v : []).map(fotoMini).join("")}<span class="b claro mini sobe">Adicionar fotos<input type="file" accept="image/*" multiple data-upm="${esc(d.pasta || "geral")}" aria-label="Adicionar fotos"></span></div>${ajuda}</div>`;
      case "linhas": return `<div class="${cls}"><span class="rotulo">${esc(d.r)}</span>${ajuda}<div class="linhas" data-linhas="${d.k}">${(Array.isArray(v) ? v : []).map(l => linhaHTML(d, l)).join("")}</div><div><button type="button" class="b claro mini" data-add="${d.k}">+ ${esc(d.novo || "Adicionar")}</button></div></div>`;
      default: return `<div class="${cls}"><label for="${id}">${esc(d.r)}</label><input type="text" ${a} value="${esc(v ?? "")}" ${d.fixo ? "readonly" : ""} ${d.dica ? `placeholder="${esc(d.dica)}"` : ""}>${ajuda}</div>`;
    }
  }
  const fotoMini = u => `<span class="f"><img src="${esc(u)}" alt=""><input type="hidden" value="${esc(u)}"><button type="button" data-tira aria-label="Remover foto">×</button></span>`;
  const linhaHTML = (d, l = {}) => `<div class="linha">${d.cols.map(c => campoHTML(c, l[c.k], "data-c")).join("")}
    <div class="l-acoes"><button type="button" class="b claro mini" data-sobe aria-label="Mover para cima">↑</button><button type="button" class="b claro mini" data-desce aria-label="Mover para baixo">↓</button><button type="button" class="b perigo mini" data-remove>Remover</button></div></div>`;
  function valorDe(el, d) {
    if (!el) return d.t === "sim" ? false : "";
    if (d.t === "sim") return el.checked;
    if (d.t === "numero") return el.value === "" ? null : Number(String(el.value).replace(",", "."));
    if (d.t === "lista") return el.value.split("\n").map(s => s.trim()).filter(Boolean);
    if (d.t === "data") return el.value || null;
    return el.value.trim();
  }
  function lerForm(form, defs) {
    const o = {};
    defs.forEach(d => {
      if (d.t === "linhas") o[d.k] = [...form.querySelectorAll(`[data-linhas="${d.k}"] > .linha`)].map(l => Object.fromEntries(d.cols.map(c => [c.k, valorDe(l.querySelector(`[data-c="${c.k}"]`), c)]))).filter(l => d.cols.some(c => l[c.k] !== "" && l[c.k] != null && l[c.k] !== false));
      else if (d.t === "fotos") o[d.k] = [...form.querySelectorAll(`[data-fotos="${d.k}"] input[type=hidden]`)].map(i => i.value);
      else o[d.k] = valorDe(form.querySelector(`[data-k="${d.k}"]`), d);
    });
    return o;
  }
  /* Liga os botões de um formulário: enviar foto, adicionar/remover/mover linhas */
  function ligarForm(form, defs) {
    form.addEventListener("click", e => {
      const add = e.target.closest("[data-add]");
      if (add) { const d = defs.find(x => x.k === add.dataset.add); form.querySelector(`[data-linhas="${d.k}"]`).insertAdjacentHTML("beforeend", linhaHTML(d)); const n = form.querySelector(`[data-linhas="${d.k}"] > .linha:last-child input`); if (n) n.focus(); return; }
      const l = e.target.closest(".linha");
      if (e.target.closest("[data-remove]") && l) return l.remove();
      if (e.target.closest("[data-sobe]") && l && l.previousElementSibling) return l.previousElementSibling.before(l);
      if (e.target.closest("[data-desce]") && l && l.nextElementSibling) return l.nextElementSibling.after(l);
      if (e.target.closest("[data-tira]")) return e.target.closest(".f").remove();
    });
    form.addEventListener("change", async e => {
      const up = e.target.closest("input[type=file]");
      if (up) {
        const botao = up.parentElement, txt = botao.firstChild; const antes = txt.textContent; txt.textContent = "Enviando…";
        try {
          if (up.dataset.upm != null) { for (const f of up.files) botao.insertAdjacentHTML("beforebegin", fotoMini(await banco.enviarFoto(f, up.dataset.upm))); }
          else if (up.files[0]) { const u = await banco.enviarFoto(up.files[0], up.dataset.up); const cx = up.closest(".foto-l"); cx.querySelector("input[type=text]").value = u; cx.querySelector("img").src = u; }
        } catch (err) { alert("Não foi possível enviar a foto: " + err.message); }
        txt.textContent = antes; up.value = ""; return;
      }
      const url = e.target.closest(".foto-l input[type=text]"); if (url) url.closest(".foto-l").querySelector("img").src = url.value;
    });
  }

  /* ====================== tela genérica: lista + edição ====================== */
  /* def: { tabela, titulo, sub, ordem, um, defs(linha, novo), novo(), resumo(linha) -> {foto, t, d}, validar(obj, novo), preparar(obj), filtros } */
  async function telaLista(def, main) {
    main.innerHTML = `<div class="cab"><div><h2>${esc(def.titulo)}</h2>${def.sub ? `<p class="sub">${esc(def.sub)}</p>` : ""}</div><button class="b" id="novo">+ ${esc(def.um)}</button></div><div id="extra"></div><div class="lista" id="lista"><p class="vazio">Carregando…</p></div>`;
    let linhas = [];
    const lista = main.querySelector("#lista");
    const desenhar = () => {
      const vis = def.filtrar ? linhas.filter(def.filtrar) : linhas;
      lista.innerHTML = vis.length ? vis.map(l => { const r = def.resumo(l); return `<div class="item" data-id="${esc(l.id)}">
        ${r.foto ? `<img class="mini-foto" src="${esc(r.foto)}" alt="" loading="lazy">` : `<span class="mini-foto vazia">${esc(String(r.t || "?").trim()[0] || "?")}</span>`}
        <div style="min-width:0"><div class="t">${r.t}</div><div class="d">${r.d || ""}</div></div>
        <div class="acoes"><button class="b claro mini" data-ed>Editar</button><button class="b perigo mini" data-del>Apagar</button></div></div>`; }).join("")
        : `<p class="vazio">Nada por aqui ainda. Toque em “+ ${esc(def.um)}”.</p>`;
    };
    const carregar = async () => { try { linhas = await banco.listar(def.tabela, { ordem: def.ordem }); if (def.aoCarregar) await def.aoCarregar(linhas, main.querySelector("#extra"), desenhar); desenhar(); } catch (e) { lista.innerHTML = `<p class="vazio">Não foi possível carregar: ${esc(e.message)}</p>`; } };
    main.querySelector("#novo").onclick = () => editar(def, def.novo(linhas), true, main, () => telaLista(def, main));
    lista.addEventListener("click", async e => {
      const it = e.target.closest(".item"); if (!it) return;
      const l = linhas.find(x => String(x.id) === it.dataset.id); if (!l) return;
      if (e.target.closest("[data-ed]")) return editar(def, l, false, main, () => telaLista(def, main));
      if (e.target.closest("[data-del]")) {
        if (!confirm(`Apagar “${def.resumo(l).t.replace(/<[^>]+>/g, "").trim()}”? Isso não pode ser desfeito.`)) return;
        try { if (def.podeApagar) await def.podeApagar(l); await banco.apagar(def.tabela, l.id); await carregar(); } catch (err) { alert(err.message); }
      }
    });
    await carregar();
  }
  function editar(def, linha, novo, main, voltar) {
    const defs = def.defs(linha, novo);
    main.innerHTML = `<div class="cab"><div><h2>${novo ? "Novo: " : "Editar: "}${esc(def.um.toLowerCase())}</h2></div><button class="b claro" id="canc">← Voltar sem salvar</button></div>
    <form class="ed" novalidate><div class="campos">${defs.map(d => campoHTML(d, linha[d.k])).join("")}</div>
    <div class="rodape-f"><button class="b" type="submit">Salvar</button><p class="aviso" role="status"></p></div></form>`;
    const form = main.querySelector("form"), aviso = form.querySelector(".aviso");
    ligarForm(form, defs);
    main.querySelector("#canc").onclick = voltar;
    /* Sugere o endereço (id) a partir do título */
    const idEl = form.querySelector('[data-k="id"]'), tEl = form.querySelector('[data-k="titulo"]');
    if (novo && idEl && tEl && !idEl.readOnly) tEl.addEventListener("blur", () => { if (!idEl.value) idEl.value = slug(tEl.value); });
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const btn = form.querySelector("[type=submit]"), o = { ...lerForm(form, defs) };
      if (!novo) o.id = linha.id; else if (idEl) o.id = slug(o.id || o.titulo);
      const erro = def.validar ? def.validar(o, novo) : "";
      if (erro) { aviso.className = "aviso erro"; aviso.textContent = erro; return; }
      if (def.preparar) def.preparar(o);
      btn.disabled = true; aviso.className = "aviso"; aviso.textContent = "Salvando…";
      try { await banco.salvar(def.tabela, o); voltar(); }
      catch (err) { aviso.className = "aviso erro"; aviso.textContent = "Não foi possível salvar: " + err.message; btn.disabled = false; }
    });
    scrollTo(0, 0);
  }
  /* Tela de registro único (perfil e ajustes) */
  async function telaUnica({ tabela, titulo, sub, defs, extra }, main) {
    main.innerHTML = `<div class="cab"><div><h2>${esc(titulo)}</h2>${sub ? `<p class="sub">${esc(sub)}</p>` : ""}</div></div><p class="vazio">Carregando…</p>`;
    let l; try { l = (await banco.listar(tabela))[0] || { id: 1 }; } catch (e) { main.querySelector(".vazio").textContent = "Não foi possível carregar: " + e.message; return; }
    main.querySelector(".vazio").outerHTML = `<form class="ed" novalidate><div class="campos">${defs.map(d => campoHTML(d, l[d.k])).join("")}</div>
      <div class="rodape-f"><button class="b" type="submit">Salvar</button><p class="aviso" role="status"></p></div></form>${extra || ""}`;
    const form = main.querySelector("form"), aviso = form.querySelector(".aviso");
    ligarForm(form, defs);
    form.addEventListener("submit", async e => {
      e.preventDefault(); const btn = form.querySelector("[type=submit]");
      btn.disabled = true; aviso.className = "aviso"; aviso.textContent = "Salvando…";
      try { await banco.salvar(tabela, { ...lerForm(form, defs), id: 1 }); aviso.className = "aviso ok"; aviso.textContent = "Salvo. Já está no site."; }
      catch (err) { aviso.className = "aviso erro"; aviso.textContent = "Não foi possível salvar: " + err.message; }
      btn.disabled = false;
    });
  }

  /* ====================== as abas ====================== */
  let SECOES = [], GRUPOS = [];
  const carregarApoio = async () => { [SECOES, GRUPOS] = await Promise.all([banco.listar("secoes", { ordem: "ordem.asc" }), banco.listar("grupos", { ordem: "ordem.asc" }).catch(() => [])]); };
  const TIPOS = ["Reels", "Story", "Live", "Provador", "Post", "Achados", "Vitrine"];
  let filtroSecao = "";

  const telas = {
    vitrines: main => telaLista({
      tabela: "vitrines", titulo: "Vitrines", um: "Vitrine", ordem: "ordem.asc,criado_em.desc",
      sub: "Cada vitrine é um post, live ou lista de achados, com os produtos e os links.",
      async aoCarregar(linhas, extra, desenhar) {
        await carregarApoio();
        extra.innerHTML = `<div class="filtros"><span class="rotulo">Seção</span><select id="fsec" style="border:1px solid var(--line);border-radius:8px;padding:8px 10px;background:#fff"><option value="">Todas (${linhas.length})</option>${SECOES.map(s => `<option value="${esc(s.id)}" ${s.id === filtroSecao ? "selected" : ""}>${esc(s.titulo)} (${linhas.filter(v => v.secao === s.id).length})</option>`).join("")}</select></div>`;
        extra.querySelector("#fsec").onchange = e => { filtroSecao = e.target.value; desenhar(); };
      },
      filtrar: v => !filtroSecao || v.secao === filtroSecao,
      resumo: v => ({ foto: v.capa || ((v.produtos || []).find(p => p.foto) || {}).foto, t: esc(v.titulo) + (v.visivel === false ? '<span class="tag av">Oculta</span>' : "") + (v.destaque ? '<span class="tag on">Destaque</span>' : ""),
        d: esc([(SECOES.find(s => s.id === v.secao) || {}).titulo || v.secao, v.tipo, v.loja].filter(Boolean).join(" · ")) + ` · ${(v.produtos || []).length} peças` }),
      novo: () => ({ secao: filtroSecao || (SECOES[0] || {}).id || "", titulo: "", tipo: "Reels", loja: "", capa: "", reels: "", post: "", destaque: false, visivel: true, ordem: 0, cupons: [], produtos: [], publicado_em: new Date().toISOString().slice(0, 10) }),
      defs: (l, novo) => [
        { k: "titulo", r: "Título", m: 6, dica: "Ex.: Reels 28/11" },
        { k: "id", r: "Endereço da vitrine", m: 6, fixo: !novo, ajuda: novo ? "Vira o link: seusite.com.br/#endereco. Se deixar vazio, é criado a partir do título." : "O endereço não muda depois de criado, para não quebrar links já divulgados." },
        { k: "secao", r: "Seção", t: "select", m: 4, op: () => SECOES.map(s => [s.id, s.titulo]) },
        { k: "tipo", r: "Tipo", t: "select", m: 4, op: TIPOS },
        { k: "loja", r: "Loja", m: 4, dica: "Ex.: Renner ou Várias lojas" },
        { k: "capa", r: "Foto de capa", t: "foto", m: 6, pasta: "capas", ajuda: "Sem capa, o site usa a foto de um produto." },
        { k: "publicado_em", r: "Data do post", t: "data", m: 3, ajuda: "Ordena os “últimos posts”." },
        { k: "ordem", r: "Ordem", t: "numero", m: 3, ajuda: "Menor aparece primeiro." },
        { k: "reels", r: "Link do Reels", m: 6, dica: "https://www.instagram.com/reel/…" },
        { k: "post", r: "Link do post", m: 6, dica: "https://www.instagram.com/p/…" },
        { k: "visivel", r: "Aparece no site", t: "sim", m: 6 },
        { k: "destaque", r: "Marcar como destaque", t: "sim", m: 6 },
        { k: "cupons", r: "Cupons desta vitrine", t: "linhas", novo: "Cupom", cols: [{ k: "loja", r: "Loja", m: 4 }, { k: "regra", r: "Regra", m: 5, dica: "Ex.: 30% off sem mínimo" }, { k: "codigo", r: "Código", m: 3, dica: "Vazio = desconto no link" }] },
        { k: "produtos", r: "Produtos", t: "linhas", novo: "Produto", cols: [
          { k: "nome", r: "Nome", m: 6 }, { k: "link", r: "Link de afiliado", m: 6, dica: "https://…" },
          { k: "foto", r: "Foto", t: "foto", m: 6, pasta: "produtos" }, { k: "preco", r: "Preço (R$)", t: "numero", m: 2, passo: "0.01" }, { k: "loja", r: "Loja", m: 4, dica: "Se for diferente da vitrine" },
          { k: "cat", r: "Categoria", m: 3, dica: "Roupas, Calçados…" }, { k: "tam", r: "Tamanho", m: 2 }, { k: "nota", r: "Observação", m: 4 }, { k: "botao", r: "Texto do botão", m: 3, dica: "Opcional" }] }
      ],
      validar(o, novo) { if (!o.titulo) return "Dê um título à vitrine."; if (!o.id) return "Informe o endereço da vitrine."; if (!o.secao) return "Crie uma seção antes (aba Seções).";
        if (novo && [...SECOES.map(s => s.id), ...GRUPOS.map(g => g.id), "cupons", "busca"].includes(o.id)) return "Esse endereço já é usado por uma seção. Escolha outro.";
        const semLink = o.produtos.find(p => !/^https?:\/\//i.test(p.link || "")); if (semLink) return `O produto “${semLink.nome || "sem nome"}” precisa de um link começando com https://`; return ""; },
      preparar(o) { o.produtos.forEach(p => { if (p.preco == null) delete p.preco; }); if (o.ordem == null) o.ordem = 0; }
    }, main),

    secoes: async main => {
      await telaLista({
        tabela: "secoes", titulo: "Seções", um: "Seção", ordem: "ordem.asc", sub: "As seções aparecem na página inicial e organizam as vitrines.",
        async aoCarregar(_, extra) { await carregarApoio(); extra.innerHTML = `<p class="sub">Grupos juntam várias seções num cartão só (ex.: “Lives”, com uma seção por loja). <button class="linkb" id="vergrupos">Editar grupos</button></p>`; extra.querySelector("#vergrupos").onclick = () => telas.grupos(main); },
        resumo: s => ({ foto: s.capa, t: esc(s.titulo) + (s.visivel === false ? '<span class="tag av">Oculta</span>' : "") + (s.destaque ? '<span class="tag on">Principal</span>' : "") + (s.link ? '<span class="tag">Abre outro site</span>' : s.id === CFG.secaoLoja ? '<span class="tag">Loja</span>' : ""),
          d: esc([s.grupo ? "Grupo: " + ((GRUPOS.find(g => g.id === s.grupo) || {}).titulo || s.grupo) : "", s.descricao].filter(Boolean).join(" · ") || "#" + s.id) }),
        novo: l => ({ titulo: "", descricao: "", instagram: "", link: "", capa: "", ordem: l.length + 1, visivel: true, destaque: false, fora_dos_posts: false, grupo: "", marca: "" }),
        defs: (l, novo) => [
          { k: "titulo", r: "Título", m: 6 }, { k: "id", r: "Endereço da seção", m: 6, fixo: !novo, ajuda: novo ? "Vira o link: seusite.com.br/#endereco." : "O endereço não muda depois de criado." },
          { k: "descricao", r: "Descrição curta", m: 8 }, { k: "ordem", r: "Ordem", t: "numero", m: 4 },
          { k: "capa", r: "Foto da seção", t: "foto", m: 6, pasta: "secoes", ajuda: "Sem foto, o site usa as capas das vitrines." }, { k: "instagram", r: "Instagram da seção (opcional)", m: 6, dica: "https://instagram.com/…" },
          { k: "link", r: "Abrir outro site (opcional)", m: 12, dica: "https://…", ajuda: "Se preencher, o cartão da seção leva direto para esse endereço em vez de abrir as vitrines. Use para uma loja ou site que já existe." },
          { k: "grupo", r: "Grupo", t: "select", m: 6, op: () => [["", "Nenhum (cartão próprio)"], ...GRUPOS.map(g => [g.id, g.titulo])] }, { k: "marca", r: "Nome da loja dentro do grupo", m: 6, dica: "Ex.: Renner" },
          { k: "visivel", r: "Aparece no site", t: "sim", m: 4 }, { k: "destaque", r: "Seção principal (cartão escuro e 4ª aba do menu)", t: "sim", m: 4 }, { k: "fora_dos_posts", r: "Não entra em “Últimos posts”", t: "sim", m: 4 }
        ],
        validar(o, novo) { if (!o.titulo) return "Dê um título à seção."; if (!o.id) return "Informe o endereço da seção."; if (o.link && !/^https?:\/\//i.test(o.link)) return "O link para outro site precisa começar com https://"; if (novo && (SECOES.some(s => s.id === o.id) || GRUPOS.some(g => g.id === o.id) || ["cupons", "busca"].includes(o.id))) return "Já existe uma seção ou grupo com esse endereço."; return ""; },
        async podeApagar(s) { const n = (await banco.listar("vitrines", { filtro: { secao: s.id } })).length; if (n) throw new Error(`Essa seção tem ${n} vitrine(s). Mova ou apague as vitrines antes.`); }
      }, main);
    },
    grupos: main => telaLista({
      tabela: "grupos", titulo: "Grupos de seções", um: "Grupo", ordem: "ordem.asc", sub: "Depois de criar o grupo, escolha-o em cada seção que faz parte dele (aba Seções).",
      resumo: g => ({ t: esc(g.titulo), d: esc(g.descricao || "#" + g.id) }),
      novo: l => ({ titulo: "", descricao: "", etiqueta: "", singular: "vitrine", plural: "vitrines", ordem: l.length + 1 }),
      defs: (l, novo) => [
        { k: "titulo", r: "Título", m: 6, dica: "Ex.: Lives" }, { k: "id", r: "Endereço do grupo", m: 6, fixo: !novo },
        { k: "descricao", r: "Descrição", m: 12, dica: "Ex.: Todas as lives, separadas por loja" },
        { k: "etiqueta", r: "Etiqueta", m: 3, dica: "Ex.: Live" }, { k: "singular", r: "Contagem (uma)", m: 3, dica: "live" }, { k: "plural", r: "Contagem (várias)", m: 3, dica: "lives" }, { k: "ordem", r: "Ordem", t: "numero", m: 3 }
      ],
      validar(o, novo) { if (!o.titulo) return "Dê um título ao grupo."; if (!o.id) return "Informe o endereço do grupo."; if (novo && SECOES.some(s => s.id === o.id)) return "Já existe uma seção com esse endereço."; return ""; }
    }, main),

    cupons: main => telaLista({
      tabela: "cupons_lojas", titulo: "Cupons", um: "Cupom", ordem: "ordem.asc", sub: "Aparecem em “Cupons do dia” na página inicial e na aba Cupons.",
      resumo: c => ({ foto: c.logo_url, t: esc(c.loja) + (c.ativo === false ? '<span class="tag av">Desativado</span>' : ""), d: esc([c.codigo || "Sem código", c.regra].filter(Boolean).join(" · ")) }),
      novo: l => ({ loja: "", codigo: "", regra: "", link: "", logo_url: "", dominio: "", ordem: l.length + 1, ativo: true }),
      defs: () => [
        { k: "loja", r: "Loja", m: 6 }, { k: "codigo", r: "Código do cupom", m: 6, ajuda: "Deixe vazio quando o desconto já vem no link." },
        { k: "regra", r: "Regra do desconto", m: 12, dica: "Ex.: 30% off sem mínimo, somente através dos links", ajuda: "Se começar com a porcentagem (“30% off …”), o site destaca o número." },
        { k: "link", r: "Link de afiliado da loja", m: 12, dica: "https://…", ajuda: "Ao tocar no cupom, a pessoa vai para esse link." },
        { k: "logo_url", r: "Logo da loja", t: "foto", m: 6, pasta: "logos" }, { k: "dominio", r: "Ou o site da loja", m: 6, dica: "Ex.: lojasrenner.com.br", ajuda: "Sem logo enviado, o site busca o ícone desse endereço." },
        { k: "ordem", r: "Ordem", t: "numero", m: 4 }, { k: "ativo", r: "Aparece no site", t: "sim", m: 8 }
      ],
      validar(o) { if (!o.loja) return "Informe a loja."; if (o.link && !/^https?:\/\//i.test(o.link)) return "O link precisa começar com https://"; return ""; }
    }, main),

    loja: main => telaLista({
      tabela: "desapega_pecas", titulo: "Loja (Desapega)", um: "Peça", ordem: "ordem.asc,criado_em.desc", sub: "Peças à venda. Cada uma é única: quando alguém compra, sai de venda sozinha.",
      resumo: p => { const res = p.status === "reservado" && p.reservado_ate && new Date(p.reservado_ate) > new Date(); return { foto: p.foto_url, t: esc(p.nome) + (p.status === "vendido" ? '<span class="tag on">Vendida</span>' : res ? '<span class="tag">Reservada</span>' : ""), d: `${brl(p.preco)}${p.tamanho ? " · Tam. " + esc(p.tamanho) : ""}${p.estado ? " · " + esc(p.estado) : ""}` }; },
      novo: l => ({ nome: "", preco: null, tamanho: "", estado: "", medidas: "", descricao: "", fotos: [], status: "disponivel", ordem: l.length + 1 }),
      defs: () => [
        { k: "nome", r: "Nome da peça", m: 8 }, { k: "preco", r: "Preço (R$)", t: "numero", m: 4, passo: "0.01" },
        { k: "fotos", r: "Fotos (a primeira é a principal)", t: "fotos", pasta: "desapega" },
        { k: "tamanho", r: "Tamanho", m: 3 }, { k: "estado", r: "Estado", m: 4, dica: "Ex.: Seminovo" }, { k: "medidas", r: "Medidas", m: 5, dica: "Ex.: Busto 92 cm · Comprimento 110 cm" },
        { k: "descricao", r: "Descrição", t: "area" },
        { k: "status", r: "Situação", t: "select", m: 6, op: [["disponivel", "Disponível"], ["reservado", "Reservada"], ["vendido", "Vendida"]] }, { k: "ordem", r: "Ordem", t: "numero", m: 6 }
      ],
      validar(o) { if (!o.nome) return "Dê um nome à peça."; if (!(o.preco > 0)) return "Informe o preço."; return ""; },
      preparar(o) { o.foto_url = o.fotos[0] || ""; if (o.status !== "reservado") o.reservado_ate = null; else o.reservado_ate = new Date(Date.now() + 30 * 60000).toISOString(); }
    }, main),

    pedidos: async main => {
      main.innerHTML = `<div class="cab"><div><h2>Pedidos</h2><p class="sub">Compras feitas na loja. O pagamento é confirmado sozinho pelo PagBank.</p></div></div><div class="lista" id="lista"><p class="vazio">Carregando…</p></div>`;
      const lista = main.querySelector("#lista"), ST = [["pendente", "Aguardando pagamento"], ["pago", "Pago"], ["enviado", "Enviado"], ["cancelado", "Cancelado"]];
      let peds = [];
      try { peds = await banco.listar("pedidos", { ordem: "criado_em.desc", limite: 300 }); } catch (e) { lista.innerHTML = `<p class="vazio">Não foi possível carregar: ${esc(e.message)}</p>`; return; }
      lista.innerHTML = peds.length ? peds.map(p => `<div class="caixa pedido" data-id="${esc(p.id)}">
        <div class="l1"><b>${esc(p.peca_nome || "Peça")}</b><span>${brl(p.total)} <span class="tag ${p.status === "pago" || p.status === "enviado" ? "on" : ""}">${esc((ST.find(s => s[0] === p.status) || [0, p.status])[1])}</span></span></div>
        <div class="sub">${esc(p.nome)} · ${esc(p.email)}${p.telefone ? " · " + esc(p.telefone) : ""} · ${dataHora(p.criado_em)}</div>
        <div class="sub">${p.entrega === "retirada" ? "Retirada" : `Envio (${brl(p.frete)}): ${esc([p.endereco, p.numero, p.complemento, p.bairro, p.cidade, p.uf].filter(Boolean).join(", "))} · CEP ${esc(p.cep)}`}</div>
        <div class="acoes"><select aria-label="Situação">${ST.map(([v, t]) => `<option value="${v}" ${v === p.status ? "selected" : ""}>${t}</option>`).join("")}</select><input type="text" placeholder="Código de rastreio" value="${esc(p.rastreio || "")}" aria-label="Código de rastreio"><button class="b claro mini" data-salva>Salvar</button><span class="aviso" role="status"></span></div></div>`).join("")
        : '<p class="vazio">Nenhum pedido ainda.</p>';
      lista.addEventListener("click", async e => {
        const b = e.target.closest("[data-salva]"); if (!b) return;
        const cx = b.closest(".pedido"), p = peds.find(x => x.id === cx.dataset.id), av = cx.querySelector(".aviso"), status = cx.querySelector("select").value;
        try {
          await banco.atualizar("pedidos", p.id, { status, rastreio: cx.querySelector("input").value.trim() });
          /* Manter a peça coerente com o pedido */
          if (p.peca_id && status !== p.status) { if (status === "pago" || status === "enviado") await banco.atualizar("desapega_pecas", p.peca_id, { status: "vendido", reservado_ate: null }); if (status === "cancelado") await banco.atualizar("desapega_pecas", p.peca_id, { status: "disponivel", reservado_ate: null }); }
          p.status = status; av.className = "aviso ok"; av.textContent = "Salvo";
        } catch (err) { av.className = "aviso erro"; av.textContent = err.message; }
      });
    },

    perfil: main => telaUnica({ tabela: "perfil", titulo: "Perfil", sub: "O topo do site: nome, foto e apresentação.", defs: [
      { k: "nome", r: "Nome", m: 6 }, { k: "iniciais", r: "Iniciais (desenho do topo)", m: 3, dica: "Ex.: FB" }, { k: "arroba", r: "@ do Instagram", m: 3, dica: "@seuperfil" },
      { k: "bio", r: "Frase de apresentação", m: 12 }, { k: "instagram", r: "Link do Instagram", m: 6, dica: "https://instagram.com/seuperfil" }, { k: "foto_url", r: "Foto de perfil", t: "foto", m: 6, pasta: "perfil" },
      { k: "reels", r: "Reels em destaque na página inicial (um link por linha, opcional)", t: "lista" }
    ] }, main),

    ajustes: main => telaUnica({ tabela: "config", titulo: "Ajustes", sub: "Menu, busca e entrega da loja.", defs: [
      { k: "aba_rotulo", r: "Nome da 4ª aba do menu", m: 4, dica: "Looks", ajuda: "Leva à seção principal." },
      { k: "sugestoes", r: "Sugestões da busca (uma por linha)", t: "lista", m: 8 },
      { k: "origem_texto", r: "Cidade de onde saem os envios", m: 6 }, { k: "origem_cep", r: "CEP de origem", m: 6, ajuda: "Usado para cotar o SEDEX." },
      { k: "frete_envio", r: "Frete fixo de reserva (R$)", t: "numero", m: 6, passo: "0.01", ajuda: "Vale quando a cotação automática falhar e o estado não estiver na tabela." },
      { k: "retirada_ativa", r: "Oferecer retirada em mãos", t: "sim", m: 6 }, { k: "retirada_texto", r: "Explicação da retirada", m: 12 },
      { k: "frete_tabela", r: "Tabela de frete por estado (reserva)", t: "linhas", novo: "Faixa", cols: [{ k: "uf", r: "Estados", m: 5, dica: "Ex.: SP MG ES" }, { k: "valor", r: "Valor (R$)", t: "numero", m: 3, passo: "0.01" }, { k: "prazo", r: "Prazo", m: 4, dica: "Ex.: 3 dias úteis" }] }
    ], extra: demo ? `<div class="caixa"><h3>Modo demonstração</h3><p class="sub">Tudo o que você editar aqui fica só neste navegador. Para voltar aos dados de exemplo:</p><p><button class="b perigo" id="zerar" type="button">Apagar minhas edições de teste</button></p></div>` : "" }, main)
      .then(() => { const z = main.querySelector("#zerar"); if (z) z.onclick = () => { if (confirm("Apagar as edições de teste e voltar aos dados de exemplo?")) { banco.apagarDemo(); location.reload(); } }; }),

    cliques: main => telaNumeros(main, "cliques"),
    visitas: main => telaNumeros(main, "visitas")
  };

  /* ====================== cliques e visitas ====================== */
  let periodo = 7;
  const contar = (linhas, chave) => { const m = new Map(); linhas.forEach(l => { const k = chave(l); if (k) m.set(k, (m.get(k) || 0) + 1); }); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
  const rank = (titulo, pares, max = 12) => `<div class="caixa"><h3>${esc(titulo)}</h3>${pares.length ? `<div class="rank">${pares.slice(0, max).map(([k, n]) => `<div style="--p:${Math.round(n / pares[0][1] * 100)}%"><span>${esc(k)}</span><b>${n}</b></div>`).join("")}</div>` : '<p class="sub">Sem dados no período.</p>'}</div>`;
  async function telaNumeros(main, tipo) {
    main.innerHTML = `<div class="cab"><div><h2>${tipo === "cliques" ? "Cliques" : "Visitas"}</h2><p class="sub">${tipo === "cliques" ? "O que as pessoas tocaram: produtos, cupons e lojas." : "Quantas pessoas entraram, de onde vieram e o que viram."}</p></div>
      <div class="filtros">${[7, 30, 90].map(d => `<button class="b ${d === periodo ? "" : "claro"} mini" data-d="${d}">${d} dias</button>`).join("")}</div></div><div id="nums"><p class="vazio">Carregando…</p></div>`;
    main.querySelectorAll("[data-d]").forEach(b => b.onclick = () => { periodo = +b.dataset.d; telaNumeros(main, tipo); });
    const cx = main.querySelector("#nums");
    let l; try { l = await banco.listar(tipo, { filtro: { criado_em: ["gte", new Date(Date.now() - periodo * 864e5).toISOString()] }, ordem: "criado_em.desc", limite: 20000 }); } catch (e) { cx.innerHTML = `<p class="vazio">Não foi possível carregar: ${esc(e.message)}</p>`; return; }
    /* barras por dia */
    const dias = []; for (let i = periodo - 1; i >= 0; i--) dias.push(new Date(Date.now() - i * 864e5).toLocaleDateString("sv"));
    const porDia = Object.fromEntries(dias.map(d => [d, 0])); l.forEach(x => { const d = new Date(x.criado_em).toLocaleDateString("sv"); if (d in porDia) porDia[d]++; });
    const mx = Math.max(1, ...Object.values(porDia));
    const grafico = `<div class="caixa"><h3>Por dia</h3><div class="dias" role="img" aria-label="${tipo} por dia">${dias.map(d => `<i style="height:${Math.round(porDia[d] / mx * 100)}%" title="${d.slice(8)}/${d.slice(5, 7)}: ${porDia[d]}"></i>`).join("")}</div><div class="dias-l"><span>${dias[0].slice(8)}/${dias[0].slice(5, 7)}</span><span>hoje</span></div></div>`;
    if (tipo === "cliques") {
      const vits = await banco.listar("vitrines").catch(() => []), nomeV = id => (vits.find(v => v.id === id) || {}).titulo || id;
      cx.innerHTML = `<div class="nums"><div class="num"><b>${l.length}</b><span>Cliques</span></div><div class="num"><b>${l.filter(x => x.alvo === "produto").length}</b><span>Em produtos</span></div><div class="num"><b>${l.filter(x => x.alvo === "cupom").length}</b><span>Cupons copiados</span></div><div class="num"><b>${l.filter(x => x.alvo === "loja").length}</b><span>Idas à loja</span></div></div>
        ${grafico}<div class="duas">${rank("Produtos mais clicados", contar(l.filter(x => x.alvo === "produto"), x => x.nome))}${rank("Lojas", contar(l, x => x.loja))}${rank("Cupons copiados", contar(l.filter(x => x.alvo === "cupom"), x => [x.loja, x.nome].filter(Boolean).join(" · ")))}${rank("Vitrines", contar(l.filter(x => x.vitrine_id), x => nomeV(x.vitrine_id)))}</div>`;
    } else {
      const unicos = new Set(l.map(x => x.visitante)).size;
      cx.innerHTML = `<div class="nums"><div class="num"><b>${unicos}</b><span>Pessoas</span></div><div class="num"><b>${l.length}</b><span>Páginas vistas</span></div><div class="num"><b>${unicos ? (l.length / unicos).toFixed(1).replace(".", ",") : "0"}</b><span>Páginas por pessoa</span></div></div>
        ${grafico}<div class="duas">${rank("Páginas mais vistas", contar(l, x => x.pagina))}${rank("De onde vieram", contar(l, x => x.origem || "Direto / não identificado"))}${rank("Aparelho", contar(l, x => x.aparelho))}</div>`;
    }
  }

  /* ====================== moldura e entrada ====================== */
  const ABAS = [["vitrines", "Vitrines"], ["secoes", "Seções"], ["cupons", "Cupons"], ["loja", "Loja"], ["pedidos", "Pedidos"], ["perfil", "Perfil"], ["ajustes", "Ajustes"], ["cliques", "Cliques"], ["visitas", "Visitas"]];
  function moldura() {
    const s = banco.sessao();
    raiz.innerHTML = `${demo ? '<div class="demo">Modo demonstração: as edições ficam só neste navegador. Veja o README para ligar o banco de dados.</div>' : ""}
    <div class="topo"><div class="topo-l"><b>Painel</b><small>${esc((s && s.email) || "")}</small><a class="b claro mini" href="../" target="_blank" rel="noopener">Ver o site ↗</a>${demo ? "" : '<button class="b claro mini" id="sair">Sair</button>'}</div>
    <nav class="abas" aria-label="Abas">${ABAS.map(([k, t]) => `<button data-aba="${k}" ${k === abaAtual ? 'aria-current="page"' : ""}>${t}</button>`).join("")}</nav></div><main></main>`;
    const main = raiz.querySelector("main");
    raiz.querySelector(".abas").addEventListener("click", e => { const b = e.target.closest("[data-aba]"); if (!b) return; abaAtual = b.dataset.aba; raiz.querySelectorAll(".abas button").forEach(x => x.toggleAttribute("aria-current", x === b)); if (b.hasAttribute("aria-current")) b.setAttribute("aria-current", "page"); telas[abaAtual](main); scrollTo(0, 0); });
    const sair = raiz.querySelector("#sair"); if (sair) sair.onclick = () => { banco.sair(); entrar(); };
    telas[abaAtual](main);
  }
  function entrar() {
    raiz.innerHTML = `<form class="entrar" novalidate><h1>Painel</h1>
      <div class="cp"><label for="em">E-mail</label><input id="em" type="email" autocomplete="username" required></div>
      <div class="cp"><label for="se">Senha</label><input id="se" type="password" autocomplete="current-password" required></div>
      <button class="b" type="submit" style="justify-content:center">Entrar</button><p class="aviso erro" role="alert"></p></form>`;
    const f = raiz.querySelector("form");
    f.addEventListener("submit", async e => {
      e.preventDefault(); const b = f.querySelector("button"), av = f.querySelector(".aviso");
      b.disabled = true; av.textContent = "";
      try { await banco.entrar(f.querySelector("#em").value.trim(), f.querySelector("#se").value); moldura(); }
      catch (err) { av.textContent = err.message; b.disabled = false; }
    });
  }
  banco.sessao() ? moldura() : entrar();
})();
