/* Painel: edita tudo o que aparece no site. */
(() => {
  "use strict";
  const { CFG, demo, banco, novoId } = window.Vitrine;
  const raiz = document.getElementById("painel");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const brl = v => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const slug = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, "e").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  const dataHora = t => t ? new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
  const idReservado = id => ["cupons", "busca", "compra-ok", "compra-pendente", "compra-erro"].includes(id) || id.startsWith("loja-") || id.startsWith("comprar-");
  let abaAtual = "vitrines";

  /* ====================== campos de formulário ======================
     Cada campo é descrito por { k, r (rótulo), t (tipo), m (largura 2 a 12), ajuda, op (opções) }
     Tipos: texto, area, numero, data, sim, select, foto, fotos, lista (uma por linha), linhas (tabela) */
  function campoHTML(d, v, attr = "data-k") {
    const id = "c" + String(Math.random()).slice(2, 9), cls = `cp m${d.m || 12}${d.t === "sim" ? " sim" : ""}`, ajuda = d.ajuda ? `<span class="ajuda">${esc(d.ajuda)}</span>` : "";
    const a = `${attr}="${d.k}" id="${id}"`;
    switch (d.t) {
      case "grupo": return `<details class="cp m12 grupo"><summary>${esc(d.r)}</summary><div class="campos">${d.campos.map(c => campoHTML(c, (v || {})[c.k])).join("")}</div></details>`;
      case "sim": return `<div class="${cls}"><input type="checkbox" ${a} ${v ? "checked" : ""}><label for="${id}">${esc(d.r)}</label></div>`;
      case "area": return `<div class="${cls}"><label for="${id}">${esc(d.r)}</label><textarea ${a}>${esc(v)}</textarea>${ajuda}</div>`;
      case "lista": return `<div class="${cls}"><label for="${id}">${esc(d.r)}</label><textarea ${a}>${esc((Array.isArray(v) ? v : []).join("\n"))}</textarea>${ajuda}</div>`;
      case "numero": return `<div class="${cls}"><label for="${id}">${esc(d.r)}</label><input type="number" step="${d.passo || "any"}" inputmode="decimal" ${a} value="${esc(v ?? "")}">${ajuda}</div>`;
      case "data": return `<div class="${cls}"><label for="${id}">${esc(d.r)}</label><input type="date" ${a} value="${esc(String(v || "").slice(0, 10))}">${ajuda}</div>`;
      case "select": return `<div class="${cls}"><label for="${id}">${esc(d.r)}</label><select ${a}>${(typeof d.op === "function" ? d.op() : d.op).map(o => { const [val, txt] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(val)}" ${String(val) === String(v ?? "") ? "selected" : ""}>${esc(txt)}</option>`; }).join("")}</select>${ajuda}</div>`;
      case "foto": return `<div class="${cls}"><label for="${id}">${esc(d.r)}</label><div class="foto-l"><img src="${esc(v || "")}" alt="" referrerpolicy="no-referrer"><input type="text" ${a} value="${esc(v || "")}" placeholder="Cole o endereço da imagem ou envie"><span class="b claro mini sobe">Enviar<input type="file" accept="image/*" data-up="${esc(d.pasta || "geral")}" aria-label="Enviar foto"></span></div>${ajuda}</div>`;
      case "fotos": return `<div class="${cls}"><span class="rotulo">${esc(d.r)}</span><div class="fotos" data-fotos="${d.k}">${(Array.isArray(v) ? v : []).map(fotoMini).join("")}<span class="b claro mini sobe">Adicionar fotos<input type="file" accept="image/*" multiple data-upm="${esc(d.pasta || "geral")}" aria-label="Adicionar fotos"></span></div>${ajuda}</div>`;
      case "linhas": return `<div class="${cls}"><span class="rotulo">${esc(d.r)}</span>${ajuda}<div class="linhas" data-linhas="${d.k}">${(Array.isArray(v) ? v : []).map(l => linhaHTML(d, l)).join("")}</div><div><button type="button" class="b claro mini" data-add="${d.k}">+ ${esc(d.novo || "Adicionar")}</button></div></div>`;
      default: return `<div class="${cls}"><label for="${id}">${esc(d.r)}</label><input type="text" ${a} value="${esc(v ?? "")}" ${d.fixo ? "readonly" : ""} ${d.dica ? `placeholder="${esc(d.dica)}"` : ""}>${ajuda}</div>`;
    }
  }
  const fotoMini = u => `<span class="f"><img src="${esc(u)}" alt="" referrerpolicy="no-referrer"><input type="hidden" value="${esc(u)}"><button type="button" class="f-del" data-tira aria-label="Remover foto">×</button><span class="f-ord"><button type="button" data-esq aria-label="Mover foto para a esquerda">←</button><button type="button" data-dir aria-label="Mover foto para a direita">→</button></span></span>`;
  function linhaHTML(d, l = {}) {
    /* Preserva campos extras do JSON (ex.: tam, botao) que não estão nas colunas visíveis */
    const conhecidas = new Set(d.cols.map(c => c.k));
    const extras = Object.fromEntries(Object.entries(l || {}).filter(([k, val]) => !conhecidas.has(k) && val !== undefined && val !== ""));
    const extraAttr = Object.keys(extras).length ? ` data-extra="${esc(JSON.stringify(extras))}"` : "";
    return `<div class="linha"${extraAttr}>${d.cols.map(c => campoHTML(c, l[c.k], "data-c")).join("")}
    <div class="l-acoes"><button type="button" class="b claro mini" data-sobe aria-label="Mover para cima">↑</button><button type="button" class="b claro mini" data-desce aria-label="Mover para baixo">↓</button><button type="button" class="b perigo mini" data-remove>Remover</button></div></div>`;
  }
  function valorDe(el, d) {
    if (!el) return d.t === "sim" ? false : "";
    if (d.t === "sim") return el.checked;
    if (d.t === "numero") return el.value === "" ? null : Number(String(el.value).replace(",", "."));
    if (d.t === "lista") return el.value.split("\n").map(s => s.trim()).filter(Boolean);
    if (d.t === "data") return el.value || null;
    return el.value.trim();
  }
  /* Campos de dentro dos grupos recolhidos contam como campos normais */
  const plano = defs => defs.flatMap(d => d.t === "grupo" ? plano(d.campos) : [d]);
  function lerForm(form, defs) {
    const o = {};
    plano(defs).forEach(d => {
      if (d.t === "linhas") o[d.k] = [...form.querySelectorAll(`[data-linhas="${d.k}"] > .linha`)].map(l => {
        let extra = {};
        if (l.dataset.extra) { try { extra = JSON.parse(l.dataset.extra); } catch {} }
        return { ...extra, ...Object.fromEntries(d.cols.map(c => [c.k, valorDe(l.querySelector(`[data-c="${c.k}"]`), c)])) };
      }).filter(l => d.cols.some(c => l[c.k] !== "" && l[c.k] != null && l[c.k] !== false));
      else if (d.t === "fotos") o[d.k] = [...form.querySelectorAll(`[data-fotos="${d.k}"] input[type=hidden]`)].map(i => i.value);
      else o[d.k] = valorDe(form.querySelector(`[data-k="${d.k}"]`), d);
    });
    return o;
  }
  /* Liga os botões de um formulário: enviar foto, reordenar fotos, adicionar/remover/mover linhas */
  function ligarForm(form, defs) {
    form.addEventListener("click", e => {
      const add = e.target.closest("[data-add]");
      if (add) { const d = plano(defs).find(x => x.k === add.dataset.add); form.querySelector(`[data-linhas="${d.k}"]`).insertAdjacentHTML("beforeend", linhaHTML(d)); const n = form.querySelector(`[data-linhas="${d.k}"] > .linha:last-child input`); if (n) n.focus(); return; }
      const l = e.target.closest(".linha");
      if (e.target.closest("[data-remove]") && l) return l.remove();
      if (e.target.closest("[data-sobe]") && l && l.previousElementSibling) return l.previousElementSibling.before(l);
      if (e.target.closest("[data-desce]") && l && l.nextElementSibling) return l.nextElementSibling.after(l);
      const f = e.target.closest(".f");
      if (e.target.closest("[data-tira]") && f) return f.remove();
      if (e.target.closest("[data-esq]") && f && f.previousElementSibling && f.previousElementSibling.classList.contains("f")) return f.previousElementSibling.before(f);
      if (e.target.closest("[data-dir]") && f && f.nextElementSibling && f.nextElementSibling.classList.contains("f")) return f.nextElementSibling.after(f);
    });
    const atualizarPreviewFoto = input => {
      const img = input.closest(".foto-l").querySelector("img");
      img.referrerPolicy = "no-referrer";
      img.setAttribute("src", input.value.trim());
    };
    form.addEventListener("input", e => {
      const url = e.target.closest(".foto-l input[type=text]");
      if (url) atualizarPreviewFoto(url);
    });
    form.addEventListener("change", async e => {
      const up = e.target.closest("input[type=file]");
      if (up) {
        const botao = up.parentElement, txt = botao.firstChild; const antes = txt.textContent; txt.textContent = "Enviando…";
        try {
          if (up.dataset.upm != null) { for (const f of up.files) botao.insertAdjacentHTML("beforebegin", fotoMini(await banco.enviarFoto(f, up.dataset.upm))); }
          else if (up.files[0]) { const u = await banco.enviarFoto(up.files[0], up.dataset.up); const cx = up.closest(".foto-l"); const inp = cx.querySelector("input[type=text]"); inp.value = u; atualizarPreviewFoto(inp); }
        } catch (err) { alert("Não foi possível enviar a foto: " + err.message); }
        txt.textContent = antes; up.value = ""; return;
      }
      const url = e.target.closest(".foto-l input[type=text]");
      if (url) atualizarPreviewFoto(url);
    });
  }

  /* ====================== editor rápido de capa ====================== */
  function abrirEditorCapa({ titulo, sub = "", atual = "", fallback = "", pasta = "capas", opcoes = [], aoSalvar }) {
    document.querySelector(".modal-fundo")?.remove();
    const fotosUnicas = [];
    const vistas = new Set();
    opcoes.forEach(o => { if (o && o.foto && !vistas.has(o.foto)) { vistas.add(o.foto); fotosUnicas.push(o); } });
    const modal = document.createElement("div");
    modal.className = "modal-fundo";
    modal.innerHTML = `<div class="modal-cx" role="dialog" aria-modal="true" aria-label="Editar capa">
      <div class="cab"><div><h3>${esc(titulo)}</h3>${sub ? `<p class="sub">${esc(sub)}</p>` : ""}</div><button type="button" class="b claro mini" id="m-fechar" aria-label="Fechar">✕</button></div>
      <div class="capa-ed">
        <div class="capa-prev"><img id="m-img" src="" alt="" referrerpolicy="no-referrer"><span class="capa-tag" id="m-tag"></span></div>
        <div class="capa-ctrl">
          <div class="filtros">
            <span class="b mini sobe">Enviar nova foto<input type="file" accept="image/*" id="m-up" aria-label="Enviar nova foto"></span>
            <button type="button" class="b claro mini" id="m-auto">Usar automática</button>
          </div>
          <div class="cp"><label for="m-url">Ou cole o endereço da foto</label><input type="text" id="m-url" value="${esc(atual)}" placeholder="https://…"></div>
          <p class="aviso" id="m-aviso" role="status"></p>
        </div>
      </div>
      ${fotosUnicas.length ? `<div class="capa-opcoes"><span class="rotulo">Ou toque numa foto deste post</span><div class="capa-grid">${fotosUnicas.map(o => `<button type="button" class="capa-op" data-u="${esc(o.foto)}" title="${esc(o.label || "")}"><img src="${esc(o.foto)}" alt="" loading="lazy" referrerpolicy="no-referrer"><span>${esc(o.label || "")}</span></button>`).join("")}</div></div>` : ""}
      <div class="modal-rodape"><button type="button" class="b" id="m-salvar">Salvar capa</button><button type="button" class="b claro" id="m-canc">Cancelar</button></div>
    </div>`;
    document.body.append(modal);
    const img = modal.querySelector("#m-img"), tag = modal.querySelector("#m-tag"), inp = modal.querySelector("#m-url"), av = modal.querySelector("#m-aviso");
    const fechar = () => { modal.remove(); document.removeEventListener("keydown", onKey); };
    const onKey = e => { if (e.key === "Escape") fechar(); };
    document.addEventListener("keydown", onKey);
    const atualizar = () => {
      const v = inp.value.trim(), mostra = v || fallback;
      img.referrerPolicy = "no-referrer";
      img.setAttribute("src", mostra || "");
      tag.textContent = v ? "Capa escolhida" : (fallback ? "Automática" : "Sem capa");
      modal.querySelectorAll(".capa-op").forEach(b => b.classList.toggle("ativa", b.dataset.u === v));
    };
    atualizar();
    inp.addEventListener("input", atualizar);
    modal.addEventListener("click", e => {
      if (e.target === modal || e.target.closest("#m-fechar") || e.target.closest("#m-canc")) return fechar();
      const op = e.target.closest(".capa-op");
      if (op) { inp.value = op.dataset.u; av.textContent = ""; atualizar(); }
    });
    modal.querySelector("#m-auto").onclick = () => { inp.value = ""; av.textContent = ""; atualizar(); };
    modal.querySelector("#m-up").addEventListener("change", async e => {
      const arq = e.target.files[0]; if (!arq) return;
      const btn = e.target.parentElement, txt = btn.firstChild, antes = txt.textContent;
      txt.textContent = "Enviando…"; av.className = "aviso"; av.textContent = "";
      try { inp.value = await banco.enviarFoto(arq, pasta); atualizar(); }
      catch (err) { av.className = "aviso erro"; av.textContent = "Não foi possível enviar a foto: " + err.message; }
      txt.textContent = antes; e.target.value = "";
    });
    modal.querySelector("#m-salvar").onclick = async () => {
      const btn = modal.querySelector("#m-salvar"), val = inp.value.trim();
      btn.disabled = true; av.className = "aviso"; av.textContent = "Salvando…";
      try { await aoSalvar(val); fechar(); }
      catch (err) { av.className = "aviso erro"; av.textContent = "Não foi possível salvar: " + err.message; btn.disabled = false; }
    };
  }

  /* ====================== tela genérica: lista + edição ====================== */
  /* def: { tabela, titulo, sub, ordem, um, defs(linha, novo), novo(), resumo(linha) -> {foto, t, d}, validar(obj, novo), preparar(obj), aposSalvar(obj), voltar, editarCapa(linha, desenhar) } */
  async function telaLista(def, main) {
    main.innerHTML = `<div class="cab"><div><h2>${esc(def.titulo)}</h2>${def.sub ? `<p class="sub">${esc(def.sub)}</p>` : ""}</div><div class="acoes">${def.voltar ? `<button class="b claro" id="voltar-lista">← ${esc(def.voltar.texto)}</button>` : ""}<button class="b" id="novo">+ ${esc(def.um)}</button></div></div><div id="extra"></div><div class="lista" id="lista"><p class="vazio">Carregando…</p></div>`;
    if (def.voltar) main.querySelector("#voltar-lista").onclick = def.voltar.acao;
    let linhas = [];
    const lista = main.querySelector("#lista");
    const desenhar = () => {
      const vis = def.filtrar ? linhas.filter(def.filtrar) : linhas;
      const temCapa = Boolean(def.editarCapa);
      lista.innerHTML = vis.length ? vis.map(l => { const r = def.resumo(l); return `<div class="item" data-id="${esc(l.id)}">
        ${r.foto ? `<img class="mini-foto${temCapa ? " clicavel" : ""}" src="${esc(r.foto)}" alt="" loading="lazy" referrerpolicy="no-referrer"${temCapa ? ' data-capa title="Trocar capa"' : ""}>` : `<span class="mini-foto vazia${temCapa ? " clicavel" : ""}"${temCapa ? ' data-capa title="Escolher capa"' : ""}>${esc(String(r.t || "?").replace(/<[^>]+>/g, "").trim()[0] || "?")}</span>`}
        <div style="min-width:0"><div class="t">${r.t}</div><div class="d">${r.d || ""}</div></div>
        <div class="acoes">${temCapa ? '<button class="b claro mini" data-capa>Capa</button>' : ""}<button class="b claro mini" data-ed>Editar</button><button class="b perigo mini" data-del>Apagar</button></div></div>`; }).join("")
        : `<p class="vazio">Nada por aqui ainda. Toque em “+ ${esc(def.um)}”.</p>`;
    };
    const carregar = async () => { try { linhas = await banco.listar(def.tabela, { ordem: def.ordem }); def.linhas = linhas;
      if (def.aoCarregar) await def.aoCarregar(linhas, main.querySelector("#extra"), desenhar, (l, o) => editar(def, { ...def.novo(linhas), ...l }, true, main, () => telaLista(def, main), o));
      desenhar(); } catch (e) { lista.innerHTML = `<p class="vazio">Não foi possível carregar: ${esc(e.message)}</p>`; } };
    main.querySelector("#novo").onclick = () => editar(def, def.novo(linhas), true, main, () => telaLista(def, main));
    lista.addEventListener("click", async e => {
      const it = e.target.closest(".item"); if (!it) return;
      const l = linhas.find(x => String(x.id) === it.dataset.id); if (!l) return;
      if (def.editarCapa && e.target.closest("[data-capa]")) return def.editarCapa(l, desenhar);
      if (e.target.closest("[data-ed]")) return editar(def, l, false, main, () => telaLista(def, main));
      if (e.target.closest("[data-del]")) {
        if (!confirm(`Apagar “${def.resumo(l).t.replace(/<[^>]+>/g, "").trim()}”? Isso não pode ser desfeito.`)) return;
        try { if (def.podeApagar) await def.podeApagar(l); await banco.apagar(def.tabela, l.id); await carregar(); } catch (err) { alert(err.message); }
      }
    });
    await carregar();
  }
  function editar(def, linha, novo, main, voltar, opc = {}) {
    const defs = def.defs(linha, novo);
    main.innerHTML = `<div class="cab"><div><h2>${novo ? "Novo: " : "Editar: "}${esc(def.um.toLowerCase())}</h2></div><button class="b claro" id="canc">← Voltar sem salvar</button></div>
    <form class="ed" novalidate><div class="campos">${defs.map(d => campoHTML(d, d.t === "grupo" ? linha : linha[d.k])).join("")}</div>
    <div class="rodape-f"><button class="b" type="submit">Salvar</button><p class="aviso" role="status"></p></div></form>`;
    const form = main.querySelector("form"), aviso = form.querySelector(".aviso");
    const encerrar = () => { if (form._cancelar) form._cancelar(); };
    ligarForm(form, defs);
    if (opc.nota) form.insertAdjacentHTML("afterbegin", `<p class="nota">${esc(opc.nota)}</p>`);
    if (def.aposAbrir) def.aposAbrir(form, linha, novo, opc);
    main.querySelector("#canc").onclick = () => { encerrar(); voltar(); };
    /* Sugere o endereço (id) a partir do título */
    const idEl = form.querySelector('[data-k="id"]'), tEl = form.querySelector('[data-k="titulo"]');
    if (novo && idEl && tEl && !idEl.readOnly) tEl.addEventListener("blur", () => { if (!idEl.value) idEl.value = slug(tEl.value); });
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const btn = form.querySelector("[type=submit]"), o = { ...lerForm(form, defs) };
      if (!novo) o.id = linha.id;
      else if (idEl) { /* endereço criado a partir do título, sem repetir um que já existe */
        const base = slug(o.id || o.titulo); let id = base, n = 2;
        while (base && (def.linhas || []).some(x => x.id === id)) id = `${base}-${n++}`;
        o.id = id; }
      const erro = def.validar ? def.validar(o, novo) : "";
      if (erro) { aviso.className = "aviso erro"; aviso.textContent = erro; return; }
      if (def.preparar) def.preparar(o, linha);
      encerrar();
      btn.disabled = true; aviso.className = "aviso"; aviso.textContent = "Salvando…";
      try {
        await banco.salvar(def.tabela, o);
        if (def.aposSalvar) await def.aposSalvar(o, def.linhas || []);
        voltar();
      }
      catch (err) { aviso.className = "aviso erro"; aviso.textContent = "Não foi possível salvar: " + err.message; btn.disabled = false; }
    });
    scrollTo(0, 0);
  }
  /* Tela de registro único (perfil e ajustes) */
  async function telaUnica({ tabela, titulo, sub, defs, extra, aoCarregarLinha, preparar }, main) {
    main.innerHTML = `<div class="cab"><div><h2>${esc(titulo)}</h2>${sub ? `<p class="sub">${esc(sub)}</p>` : ""}</div></div><p class="vazio">Carregando…</p>`;
    let l; try { l = (await banco.listar(tabela))[0] || { id: 1 }; } catch (e) { main.querySelector(".vazio").textContent = "Não foi possível carregar: " + e.message; return; }
    if (aoCarregarLinha) l = aoCarregarLinha(l);
    main.querySelector(".vazio").outerHTML = `<form class="ed" novalidate><div class="campos">${defs.map(d => campoHTML(d, d.t === "grupo" ? l : l[d.k])).join("")}</div>
      <div class="rodape-f"><button class="b" type="submit">Salvar</button><p class="aviso" role="status"></p></div></form>${extra || ""}`;
    const form = main.querySelector("form"), aviso = form.querySelector(".aviso");
    ligarForm(form, defs);
    form.addEventListener("submit", async e => {
      e.preventDefault(); const btn = form.querySelector("[type=submit]");
      btn.disabled = true; aviso.className = "aviso"; aviso.textContent = "Salvando…";
      try {
        const dados = { ...lerForm(form, defs), id: 1 };
        if (preparar) preparar(dados);
        await banco.salvar(tabela, dados);
        aviso.className = "aviso ok"; aviso.textContent = "Salvo. Já está no site.";
      }
      catch (err) { aviso.className = "aviso erro"; aviso.textContent = "Não foi possível salvar: " + err.message; }
      btn.disabled = false;
    });
  }

  /* ====================== mensagem do Reels -> vitrine ====================== */
  const hojeISO = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const semEmoji = t => String(t).replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}]/gu, "").replace(/\s+/g, " ").trim();
  const URL_RE = /https?:\/\/[^\s<>"')]+/i;
  const extrairUrl = t => { const m = String(t || "").match(URL_RE); return m ? m[0].replace(/[.,;!?]+$/, "") : ""; };
  const soLink = t => {
    const u = extrairUrl(t);
    if (!u) return "";
    const resto = semEmoji(String(t || "").replace(u, "")).replace(/^(?:link|acesse|compre(?:\s+aqui)?|veja|aqui)\s*[:-]?\s*/i, "").replace(/^[-–•*:\s]+|[-–•*:\s]+$/g, "");
    return resto ? "" : u;
  };
  const ehLinkSocial = u => /instagram\.com|whatsapp\.com|wa\.me|wa\.link|t\.me\//i.test(u);
  const semAcento = t => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const ROUPAS_RE = /\b(vestido|calca|saia|blusa|camisa|regata|jaqueta|blazer|casaco|short|shorts|macacao|macaquinho|conjunto|body|trico|tricot|sueter|cardigan|cropped|top|kimono|colete|bermuda|pantacourt|pantalona|legging|moletom)\b/;
  const CATEGORIAS = [
    [/sandali|tenis|sapat|bota|scarpin|rasteir|tamanco|mule|chinel|papete|sapatilha|mocassim/, "Calçados"],
    [/bolsa|cinto|brinco|colar|oculos|pulseira|anel|carteira|chapeu|bone|lenco|mochila|relogio/, "Acessórios"],
    [/batom|perfume|serum|hidratante|shampoo|esmalte|maquiagem|protetor solar/, "Beleza"]
  ];
  const detectarCategoria = nome => {
    const n = semAcento(nome);
    if (!n) return "Roupas";
    if (ROUPAS_RE.test(n)) return "Roupas";
    return (CATEGORIAS.find(([re]) => re.test(n)) || [0, "Roupas"])[1];
  };
  const detectarTipoDoLink = u => {
    const s = String(u || "");
    if (/instagram\.com\/(?:share\/|[^/\s]+\/)?p\//i.test(s)) return "Carrossel";
    if (/instagram\.com\/(?:share\/|[^/\s]+\/)?(?:reel|reels)\//i.test(s)) return "Reels";
    return "";
  };
  const LOJAS_COMUNS = ["Renner", "Riachuelo", "C&A", "Farm", "Dress To", "Live", "Animale", "Fábula", "Off Premium", "Le Lis", "ZZ Mall", "Arezzo", "Schutz", "Zara", "Amaro", "Shein", "Shopee", "Amazon", "Mercado Livre", "Magalu"];
  const PALAVRAS_NAO_CUPOM = new Set(["DE", "DO", "DA", "DOS", "DAS", "E", "É", "SEM", "COM", "PARA", "POR", "NO", "NA", "NOS", "NAS", "OFF", "DESCONTO", "MINIMO", "MÍNIMO", "GRATIS", "GRÁTIS", "LINK", "LINKS", "SITE", "APP", "LOJA", "AQUI", "SOMENTE", "VALIDO", "VÁLIDO", "ACIMA", "FRETE", "ATRAVES", "ATRAVÉS", "PELO", "PELOS"]);

  function extrairNota(nomeBruto) {
    let nome = semEmoji(nomeBruto).replace(/^[-–•*:\d.)\s]+/, "").trim(), nota = "";
    const m = nome.match(/^(.+?)[\s,;-]+((?:uso|usei|usando|estou com|ideal|veste|tam(?:anho)?\.?)\s+.+)$/i);
    if (m) { nome = m[1].trim(); nota = m[2].charAt(0).toUpperCase() + m[2].slice(1); }
    return { nome, nota };
  }
  const pareceObs = t => /^(?:uso|usei|usando|estou com|ideal|veste|tam(?:anho)?\.?)\s+/i.test(semEmoji(t));

  /* Lê a mensagem que a automação do Instagram envia e devolve os dados de uma vitrine:
     título, tipo (Reels/Carrossel/etc.), link do Instagram, loja, data, cupons e peças. */
  function lerMensagem(texto, lojasConhecidas = [], tipoForcado = "") {
    const linhas = String(texto || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const r = { titulo: "", tipo: "Reels", reels: "", loja: "", publicado_em: hojeISO(), cupons: [], produtos: [], nota: "" };
    const usada = new Set();

    const iIg = linhas.findIndex(l => /instagram\.com\/(?:share\/(?:reel|p|tv)\/|(?:[^/\s]+\/)?(?:reel|reels|p|tv)\/)/i.test(l));
    if (iIg >= 0) {
      const share = linhas[iIg].match(/instagram\.com\/share\/(reel|p|tv)\/([A-Za-z0-9_-]+)/i);
      const normal = linhas[iIg].match(/instagram\.com\/(?:[^/\s]+\/)?(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
      if (share) r.reels = `https://www.instagram.com/share/${share[1].toLowerCase()}/${share[2]}/`;
      else if (normal) r.reels = `https://www.instagram.com/${normal[1].toLowerCase() === "p" ? "p" : "reel"}/${normal[2]}/`;
      usada.add(iIg);
    }

    /* tudo depois de "MAIS OFERTAS" são os grupos de WhatsApp, não peças */
    const corte = linhas.findIndex(l => /mais ofertas/i.test(l)), fim = corte >= 0 ? corte : linhas.length;
    const pareceCupom = l => /\d+\s*%|cupom|c[oó]digo|voucher|frete gr[aá]tis|cashback/i.test(l);
    const saudacao = l => /^(o+i+e*|ol[aá]|hey|e a[ií])\b|peguei|seguem?\b|aqui est/i.test(semEmoji(l));

    let primeiraPeca = fim;
    const addPeca = (nomeTxt, obsExtra, link, indices, permiteSemNome = false) => {
      const { nome, nota } = extrairNota(nomeTxt);
      if (!nome && !permiteSemNome) return false;
      const notaFinal = [nota, obsExtra ? semEmoji(obsExtra) : ""].filter(Boolean).join(" · ");
      r.produtos.push({ nome, link, foto: "", preco: null, nota: notaFinal, loja: "", cat: detectarCategoria(nome) });
      indices.forEach(idx => { usada.add(idx); primeiraPeca = Math.min(primeiraPeca, idx); });
      return true;
    };

    for (let i = 0; i < fim; i++) {
      if (usada.has(i)) continue;
      const l = linhas[i];

      /* Caso 1: nome e link na MESMA linha (ex.: "📌 Vestido midi: https://tidd.ly/xxx") */
      const uMesma = extrairUrl(l);
      if (uMesma && !soLink(l) && !ehLinkSocial(uMesma) && !pareceCupom(l) && !saudacao(l)) {
        const nomeSemUrl = l.replace(uMesma, "").replace(/[-–:|•\s]+$/, "").trim();
        if (addPeca(nomeSemUrl, "", uMesma, [i])) continue;
      }

      /* Caso 2: linha de texto + link na linha de baixo (ex.: "📌 Vestido\n🔗 https://...") */
      if (soLink(l) || pareceCupom(l) || saudacao(l)) continue;
      const uProx = i + 1 < fim && !usada.has(i + 1) ? soLink(linhas[i + 1]) : "";
      if (uProx && !ehLinkSocial(uProx)) {
        /* Se a linha anterior não foi usada e a atual parece só observação ("Uso P"), junta as duas */
        if (pareceObs(l) && i > 0 && !usada.has(i - 1) && !soLink(linhas[i - 1]) && !pareceCupom(linhas[i - 1]) && !saudacao(linhas[i - 1])) {
          if (addPeca(linhas[i - 1], l, uProx, [i - 1, i, i + 1])) { i++; continue; }
        }
        if (addPeca(l, "", uProx, [i, i + 1])) { i++; continue; }
      }

      /* Caso 3: nome na linha i, observação ("Uso P") na linha i+1, link na linha i+2 */
      const uProx2 = i + 2 < fim && !usada.has(i + 1) && !usada.has(i + 2) && pareceObs(linhas[i + 1]) ? soLink(linhas[i + 2]) : "";
      if (uProx2 && !ehLinkSocial(uProx2)) {
        if (addPeca(l, linhas[i + 1], uProx2, [i, i + 1, i + 2])) { i += 2; continue; }
      }
    }

    /* Caso 4: links soltos sem nome (ex.: "📌 https://tidd.ly/xxx" ou "https://...") — nome virá do produto-info */
    const jaTemNomeadas = r.produtos.length > 0;
    for (let i = 0; i < fim; i++) {
      if (usada.has(i)) continue;
      const l = linhas[i], uSo = soLink(l);
      if (!uSo || ehLinkSocial(uSo)) continue;
      const temMarcador = /[\p{Extended_Pictographic}•\-*]/u.test(l.replace(uSo, ""));
      const aposCupom = i > 0 && pareceCupom(linhas[i - 1]) && !usada.has(i - 1);
      if (aposCupom && jaTemNomeadas && !temMarcador) continue;
      addPeca("", "", uSo, [i], true);
    }

    /* título: a primeira linha de texto antes das peças que não é saudação, cupom nem link */
    const iTit = linhas.findIndex((l, i) => i < primeiraPeca && !usada.has(i) && !soLink(l) && !pareceCupom(l) && !saudacao(l) && semEmoji(l));
    let titulo = iTit >= 0 ? semEmoji(linhas[iTit]) : "";
    if (iTit >= 0) usada.add(iTit);

    /* detecta tipo automaticamente pelo link do Instagram (/p/ = Carrossel, /reel/ = Reels) ou pelo texto */
    const cabTexto = semAcento([titulo, ...linhas.slice(0, Math.min(primeiraPeca, 3))].join(" "));
    if (tipoForcado) r.tipo = tipoForcado;
    else if (detectarTipoDoLink(r.reels)) r.tipo = detectarTipoDoLink(r.reels);
    else if (/\bcarross?el\b/.test(cabTexto)) r.tipo = "Carrossel";
    else if (/\blive\b/.test(cabTexto)) r.tipo = "Live";
    else if (/\bprovador\b/.test(cabTexto)) r.tipo = "Provador";
    else if (/\bstor(?:y|ies)\b/.test(cabTexto)) r.tipo = "Story";
    else if (/\breels?\b/.test(cabTexto)) r.tipo = "Reels";
    else if (/\bpost\b/.test(cabTexto)) r.tipo = "Post";

    const dm = titulo.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
    if (dm) {
      const hoje = new Date(); let ano = dm[3] ? (+dm[3] < 100 ? 2000 + +dm[3] : +dm[3]) : hoje.getFullYear();
      let d = new Date(ano, +dm[2] - 1, +dm[1], 12);
      if (!dm[3] && d - hoje > 2 * 864e5) d = new Date(ano - 1, +dm[2] - 1, +dm[1], 12); /* 30/12 lido em janeiro é do ano passado */
      if (!isNaN(d)) r.publicado_em = hojeISO(d);
      titulo = titulo.replace(dm[0], "").replace(/[\s\-–|,·:]+$/, "").trim();
    }
    titulo = titulo.replace(/^(?:reels?|carross?el|post)\b[\s:–-]*/i, "").trim();
    const [, m, d] = r.publicado_em.split("-");
    r.titulo = titulo ? titulo.charAt(0).toUpperCase() + titulo.slice(1) : `${r.tipo} ${d}/${m}`;

    /* loja: a primeira loja conhecida citada no título ou no cupom (evita falso positivo de "Live" genérica) */
    const cupons = linhas.filter((l, i) => i < fim && !usada.has(i) && !soLink(l) && pareceCupom(l));
    const onde = semAcento([linhas[iTit] || "", ...cupons].join(" ")).replace(/\brchlo\b/g, "riachuelo").replace(/\bcea\b/g, "c&a");
    const lojas = [...new Set([...lojasConhecidas.map(l => String(l || "").replace(/\s*\(.*?\)\s*/g, "").trim()), ...LOJAS_COMUNS])].filter(Boolean);
    const matchesLoja = lojas.map(l => {
      const escL = semAcento(l).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const pos = onde.search(new RegExp("(^|[^a-z0-9])" + escL + "([^a-z0-9]|$)"));
      return [l, pos];
    }).filter(x => x[1] >= 0).sort((x, y) => x[1] - y[1]);
    /* Se "Live" casou mas há outra loja ou uso genérico ("live de/da/do/hoje/30/11"), ignora "Live" como marca */
    const liveGenerica = /(?:^|\s)live\s+(?:de|da|do|das|dos|hoje|ontem|com|na|no|\d{1,2}\/\d{1,2})/i.test(onde);
    const lojaEscolhida = matchesLoja.find(([l]) => !(semAcento(l) === "live" && (liveGenerica || matchesLoja.length > 1)));
    r.loja = lojaEscolhida ? lojaEscolhida[0] : "";

    cupons.forEach(l => {
      const t = semEmoji(l.replace(URL_RE, "")).trim();
      const mc = t.match(/(?:cupom|c[oó]digo|voucher)(?:\s+(?:de\s+desconto|é|e|:))?\s*:?\s*["'«“]?([A-Za-z0-9][A-Za-z0-9_-]{2,19})["'»”.,;!?]?/i);
      const cand = mc ? mc[1].toUpperCase() : "";
      const codigo = cand && !PALAVRAS_NAO_CUPOM.has(cand) ? cand : "";
      let regra = (codigo ? t.replace(mc[0], " ") : t).replace(/(\d+)\s+%/g, "$1%").replace(/\s*\|\s*/g, ", ").replace(/\s+/g, " ").replace(/^[\s,:–+\-]+|[\s,:–-]+$/g, "").toLowerCase();
      regra = (regra.charAt(0).toUpperCase() + regra.slice(1)).replace(/\br\$/g, "R$");
      const mm = t.match(/(?:acima de|a partir de|m[ií]nimo(?:\s+de)?)\s*R?\$?\s*(\d+(?:[.,]\d+)?)/i);
      const minimo = mm ? Number(mm[1].includes(",") ? mm[1].replace(/\./g, "").replace(",", ".") : mm[1].replace(/\.(?=\d{3}(?:\D|$))/g, "")) : null;
      const remarcados = /remarcad/i.test(t) && !/(?:n[aã]o\s+(?:acumula|vale|entra|pega|aplica|funciona)|exceto|fora\s+d[eo]s?|sem)\b.*remarcad/i.test(t);
      if (regra || codigo) r.cupons.push({ loja: r.loja, regra, codigo, minimo: Number.isFinite(minimo) && minimo > 0 ? minimo : null, remarcados });
      if (/s[oó] hoje|\bhoje\b|at[eé] amanh[aã]|[uú]ltim[oa]s? (horas|dias?)|rel[aâ]mpago/i.test(t)) r.nota = `Atenção: o cupom desta mensagem parece ser por tempo limitado (“${t}”). Troque ou apague o cupom quando a promoção acabar.`;
    });
    return r;
  }

  /* Preenche nome, foto e preço (e a loja, se faltar) das peças que têm link, lendo a página da loja (3 por vez, cancelável) */
  async function buscarInfo(form, st, signal) {
    const campo = (l, k) => l.querySelector(`[data-c="${k}"]`);
    const alvo = [...form.querySelectorAll('[data-linhas="produtos"] > .linha')].filter(l => /^https?:\/\//i.test(campo(l, "link").value.trim()) && (!campo(l, "foto").value.trim() || !campo(l, "preco").value || !campo(l, "nome").value.trim()));
    st.className = "aviso";
    if (!alvo.length) { st.textContent = "Todas as peças com link já têm nome, foto e preço."; return; }
    const lojaV = form.querySelector('[data-k="loja"]');
    let ok = 0, falhas = 0, concluidas = 0;
    const motivos = new Set();
    let idx = 0;
    const atualizarStatus = () => { st.textContent = `Buscando fotos e preços… ${concluidas} de ${alvo.length}`; };
    atualizarStatus();

    const trabalhador = async () => {
      while (idx < alvo.length) {
        if (signal.aborted || !document.body.contains(form)) return;
        const l = alvo[idx++];
        try {
          const r = await banco.funcaoAdmin("produto-info", { url: campo(l, "link").value.trim() }, { signal });
          if (signal.aborted || !document.body.contains(form)) return;
          if (r.foto && !campo(l, "foto").value.trim()) {
            campo(l, "foto").value = r.foto;
            const im = campo(l, "foto").closest(".foto-l").querySelector("img");
            im.referrerPolicy = "no-referrer";
            im.setAttribute("src", r.foto);
          }
          if (r.preco && !campo(l, "preco").value) campo(l, "preco").value = r.preco;
          if (r.remarcado && campo(l, "remarcado")) campo(l, "remarcado").checked = true;
          if (r.titulo && !campo(l, "nome").value.trim()) {
            campo(l, "nome").value = r.titulo;
            const catEl = campo(l, "cat");
            if (catEl && (!catEl.value.trim() || catEl.value.trim() === "Roupas")) {
              catEl.value = detectarCategoria(r.titulo);
            }
          }
          if (r.loja) {
            if (lojaV && !lojaV.value.trim()) lojaV.value = r.loja;
            else if (lojaV && semAcento(lojaV.value) !== semAcento(r.loja) && !campo(l, "loja").value.trim()) campo(l, "loja").value = r.loja;
          }
          (r.foto || r.preco || r.titulo) ? ok++ : falhas++;
        } catch (e) {
          if (e && e.name === "AbortError") return;
          falhas++;
          if (e && e.message) motivos.add(e.message);
        }
        concluidas++;
        atualizarStatus();
      }
    };

    await Promise.all(Array.from({ length: Math.min(3, alvo.length) }, trabalhador));
    if (signal.aborted || !document.body.contains(form)) { st.textContent = "Busca interrompida."; return; }
    const resumoMotivos = [...motivos].slice(0, 2).join("; ");
    st.className = falhas && !ok ? "aviso erro" : "aviso ok";
    st.textContent = `${ok} de ${alvo.length} ${alvo.length === 1 ? "peça preenchida" : "peças preenchidas"}.` + (falhas ? ` ${falhas === 1 ? "Uma não deu certo" : falhas + " não deram certo"}${resumoMotivos ? ` (${resumoMotivos})` : ""}; preencha a foto à mão.` : " Confira e salve.");
  }

  /* ====================== as abas ====================== */
  let SECOES = [], GRUPOS = [];
  const carregarApoio = async () => { [SECOES, GRUPOS] = await Promise.all([banco.listar("secoes", { ordem: "ordem.asc" }), banco.listar("grupos", { ordem: "ordem.asc" }).catch(() => [])]); };
  const secoesParaVitrine = (atual = "") => SECOES.filter(s => s.id === atual || (!s.link && s.id !== CFG.secaoLoja));
  const TIPOS = ["Reels", "Carrossel", "Story", "Live", "Provador", "Post", "Achados", "Vitrine"];
  let filtroSecao = "";

  const telas = {
    vitrines: main => {
      const fotoAuto = v => {
        const ps = Array.isArray(v.produtos) ? v.produtos : [];
        return (ps.find(p => p.foto && p.cat !== "Calçados") || ps.find(p => p.foto) || {}).foto || "";
      };
      const abrirCapaSecao = (sec, todasVits) => {
        if (!sec) return;
        const vitsDaSec = todasVits.filter(v => v.secao === sec.id);
        const opcoes = vitsDaSec.flatMap(v => [
          ...(v.capa ? [{ foto: v.capa, label: v.titulo }] : []),
          ...(v.produtos || []).filter(p => p.foto).map(p => ({ foto: p.foto, label: `${v.titulo} · ${p.nome || ""}` }))
        ]);
        const fallback = (vitsDaSec.map(v => v.capa || fotoAuto(v)).find(Boolean)) || "";
        abrirEditorCapa({
          titulo: `Capa da seção “${sec.titulo}”`,
          sub: "Aparece no cartão desta seção na página inicial. Deixe automática para mostrar o mosaico dos posts.",
          atual: sec.capa || "",
          fallback,
          pasta: "secoes",
          opcoes,
          async aoSalvar(capa) {
            await banco.atualizar("secoes", sec.id, { capa });
            sec.capa = capa;
          }
        });
      };
      return telaLista({
        tabela: "vitrines", titulo: "Vitrines", um: "Vitrine", ordem: "ordem.asc,criado_em.desc",
        sub: "Cada vitrine é um Reels (ou live, ou lista de achados) com as peças e os links. Toque em “Capa” ou na miniatura para trocar a foto de um post.",
        async aoCarregar(linhas, extra, desenhar, abrirNovo) {
          await carregarApoio();
          const lojas = (await banco.listar("cupons_lojas").catch(() => [])).map(c => c.loja);
          const opSecs = secoesParaVitrine();
          if (filtroSecao && !opSecs.some(s => s.id === filtroSecao)) filtroSecao = "";
          const secAlvo = () => opSecs.find(s => s.id === filtroSecao) || opSecs.find(s => s.destaque) || opSecs[0];
          extra.innerHTML = `<div class="caixa colar">
              <h3>Novo post: cole a mensagem</h3>
              <p class="sub">Cole a mensagem com os links das peças (com nome ou só os links, ex.: 📌 https://…): o painel busca nome, foto e preço sozinho e identifica se é Reels ou Carrossel pelo link do Instagram.</p>
              <textarea id="msg" rows="6" aria-label="Mensagem com os links das peças" placeholder="Carrossel ou Reel Renner 06/12&#10;https://www.instagram.com/p/… ou /reel/…&#10;&#10;📌 Vestido curto acetinado ideal G&#10;https://…"></textarea>
              <div class="filtros"><button class="b" id="lermsg" type="button">Montar a vitrine</button><select id="msgtipo" class="sel" aria-label="Tipo do post"><option value="">Detectar tipo</option>${TIPOS.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join("")}</select><span class="aviso erro" id="msgerro" role="alert"></span></div>
            </div>
            <div class="filtros"><span class="rotulo">Seção</span><select id="fsec" class="sel"><option value="">Todas (${linhas.length})</option>${opSecs.map(s => `<option value="${esc(s.id)}" ${s.id === filtroSecao ? "selected" : ""}>${esc(s.titulo)} (${linhas.filter(v => v.secao === s.id).length})</option>`).join("")}</select>${secAlvo() ? `<button type="button" class="b claro mini" id="capa-secao">Capa da aba ${esc(secAlvo().titulo)}</button>` : ""}</div>`;
          const btnCapaSec = extra.querySelector("#capa-secao");
          const atualizarBtnSec = () => {
            const s = secAlvo();
            if (btnCapaSec && s) btnCapaSec.textContent = `Capa da aba ${s.titulo}`;
          };
          if (btnCapaSec) btnCapaSec.onclick = () => abrirCapaSecao(secAlvo(), linhas);
          extra.querySelector("#fsec").onchange = e => { filtroSecao = e.target.value; atualizarBtnSec(); desenhar(); };
          extra.querySelector("#lermsg").onclick = () => {
            const r = lerMensagem(extra.querySelector("#msg").value, lojas, extra.querySelector("#msgtipo").value);
            if (!r.produtos.length) { extra.querySelector("#msgerro").textContent = "Não achei nenhum link de produto nessa mensagem."; return; }
            const { nota, ...vitrine } = r;
            abrirNovo(vitrine, { buscar: true, nota });
          };
        },
        filtrar: v => !filtroSecao || v.secao === filtroSecao,
        editarCapa(v, desenhar) {
          const fallback = fotoAuto(v);
          const opcoes = (v.produtos || []).filter(p => p.foto).map(p => ({ foto: p.foto, label: p.nome || "Peça" }));
          abrirEditorCapa({
            titulo: `Capa de “${v.titulo}”`,
            sub: "Essa foto aparece na aba Reels, em Último post e em Últimos posts na página inicial.",
            atual: v.capa || "",
            fallback,
            pasta: "capas",
            opcoes,
            async aoSalvar(capa) {
              await banco.atualizar("vitrines", v.id, { capa });
              v.capa = capa;
              desenhar();
            }
          });
        },
        resumo: v => ({ foto: v.capa || fotoAuto(v), t: esc(v.titulo) + (v.visivel === false ? '<span class="tag av">Oculta</span>' : "") + (v.destaque ? '<span class="tag on">Destaque</span>' : ""),
          d: esc([v.tipo || (SECOES.find(s => s.id === v.secao) || {}).titulo || v.secao, v.loja].filter(Boolean).join(" · ")) + ` · ${(v.produtos || []).length} peças` + (v.capa ? " · capa própria" : "") }),
        novo: () => ({ secao: filtroSecao || (secoesParaVitrine().find(s => s.destaque) || secoesParaVitrine()[0] || {}).id || "", titulo: "", tipo: "Reels", loja: "", capa: "", reels: "", destaque: false, visivel: true, ordem: 0, cupons: [], produtos: [], publicado_em: hojeISO() }),
        defs: (l, novo) => [
          { k: "titulo", r: "Título", m: 8, dica: "Ex.: Renner brilho além das festas" },
          { k: "publicado_em", r: "Data do post", t: "data", m: 4 },
          { k: "reels", r: "Link do Reels ou Carrossel no Instagram", m: 6, dica: "https://www.instagram.com/p/… ou /reel/…", ajuda: "Ao colar um link /p/ vira Carrossel sozinho; /reel/ vira Reels." },
          { k: "tipo", r: "Tipo", t: "select", m: 3, op: TIPOS },
          { k: "loja", r: "Loja", m: 3, dica: "Ex.: Renner ou Várias lojas" },
          { k: "secao", r: "Seção", t: "select", m: 6, op: () => secoesParaVitrine(l.secao).map(s => [s.id, s.titulo]) },
          { k: "capa", r: "Foto de capa (opcional)", t: "foto", m: 6, pasta: "capas", ajuda: "Uma foto, print do post ou toque numa peça abaixo. Sem capa, o site usa a foto da primeira peça." },
          { k: "produtos", r: "Peças", t: "linhas", novo: "Peça", ajuda: "Nome e link de cada peça. Foto, preço e se já está remarcada são buscados na página da loja.", cols: [
            { k: "nome", r: "Nome", m: 6 }, { k: "link", r: "Link", m: 6, dica: "https://…" },
            { k: "foto", r: "Foto", t: "foto", m: 6, pasta: "produtos" }, { k: "preco", r: "Preço (R$)", t: "numero", m: 2, passo: "0.01" }, { k: "nota", r: "Observação", m: 4, dica: "Ex.: Uso P" },
            { k: "loja", r: "Loja (se for outra)", m: 6 }, { k: "cat", r: "Categoria", m: 6, dica: "Roupas, Calçados, Acessórios…" },
            { k: "remarcado", r: "Peça já remarcada no site (só recebe cupom se o cupom acumular em remarcados)", t: "sim", m: 12 }] },
          { k: "cupons", r: "Cupons deste post", t: "linhas", novo: "Cupom", ajuda: "Informe o valor mínimo (ex.: 199) se o cupom não entrar em peças mais baratas, e marque se acumula em peças já remarcadas.", cols: [
            { k: "loja", r: "Loja", m: 3 }, { k: "regra", r: "Regra", m: 4, dica: "Ex.: 25% off" }, { k: "codigo", r: "Código", m: 3, dica: "Vazio = no link" }, { k: "minimo", r: "Valor mínimo (R$)", t: "numero", m: 2, passo: "0.01", dica: "199" },
            { k: "remarcados", r: "Acumula em peças já remarcadas no site", t: "sim", m: 12 }] },
          { t: "grupo", r: "Mais opções", campos: [
            { k: "id", r: "Endereço da vitrine", m: 8, fixo: !novo, ajuda: novo ? "Vira o link: seusite.com.br/#endereco. Se deixar vazio, é criado a partir do título." : "O endereço não muda depois de criado, para não quebrar links já divulgados." },
            { k: "ordem", r: "Ordem", t: "numero", m: 4, ajuda: "Menor aparece primeiro." },
            { k: "visivel", r: "Aparece no site", t: "sim", m: 6 }, { k: "destaque", r: "Marcar como destaque", t: "sim", m: 6 }] }
        ],
        /* Botão para buscar foto/preço + seletor rápido de capa + detecção automática Reels vs Carrossel */
        aposAbrir(form, linha, novo, opc) {
          const reelsInp = form.querySelector('[data-k="reels"]');
          const tipoSel = form.querySelector('[data-k="tipo"]');
          const titInp = form.querySelector('[data-k="titulo"]');
          const atualizarTituloPadrao = novoTipo => {
            if (!titInp || !novoTipo) return;
            const m = titInp.value.trim().match(/^(?:Reels?|Carross?el|Story|Live|Provador|Post|Achados|Vitrine)\s+(\d{1,2}\/\d{1,2})$/i);
            if (m) titInp.value = `${novoTipo} ${m[1]}`;
          };
          if (reelsInp && tipoSel) {
            const checarLinkIg = () => {
              const detectado = detectarTipoDoLink(reelsInp.value);
              if (detectado && tipoSel.value !== detectado) {
                tipoSel.value = detectado;
                atualizarTituloPadrao(detectado);
              }
            };
            reelsInp.addEventListener("input", checarLinkIg);
            reelsInp.addEventListener("change", checarLinkIg);
          }
          if (tipoSel) tipoSel.addEventListener("change", () => atualizarTituloPadrao(tipoSel.value));

          const capaInp = form.querySelector('[data-k="capa"]');
          const capaBox = capaInp && capaInp.closest(".cp");
          const atualizarSeletorCapa = () => {
            if (!capaBox) return;
            let bar = capaBox.querySelector(".capa-mini-pick");
            if (!bar) {
              bar = document.createElement("div");
              bar.className = "capa-mini-pick";
              capaBox.append(bar);
            }
            const atual = capaInp.value.trim();
            const fotos = [...new Set([...form.querySelectorAll('[data-linhas="produtos"] [data-c="foto"]')].map(i => i.value.trim()).filter(Boolean))];
            if (!fotos.length && !atual) { bar.innerHTML = ""; return; }
            bar.innerHTML = `${fotos.length ? `<span class="ajuda">Usar foto de uma peça como capa:</span><div class="capa-mini-lista">${fotos.map(u => `<button type="button" class="capa-mini${u === atual ? " ativa" : ""}" data-pick-capa="${esc(u)}" title="Usar esta foto como capa"><img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer"></button>`).join("")}${atual ? '<button type="button" class="b claro mini" data-limpar-capa>Limpar capa</button>' : ""}</div>` : (atual ? '<button type="button" class="b claro mini" data-limpar-capa>Limpar capa</button>' : "")}`;
          };
          if (capaBox) {
            capaBox.addEventListener("click", e => {
              const p = e.target.closest("[data-pick-capa]");
              if (p) {
                capaInp.value = p.dataset.pickCapa;
                const im = capaInp.closest(".foto-l").querySelector("img");
                im.referrerPolicy = "no-referrer";
                im.setAttribute("src", capaInp.value);
                atualizarSeletorCapa();
              }
              if (e.target.closest("[data-limpar-capa]")) {
                capaInp.value = "";
                capaInp.closest(".foto-l").querySelector("img").setAttribute("src", "");
                atualizarSeletorCapa();
              }
            });
            form.addEventListener("input", e => { if (e.target.matches('[data-k="capa"], [data-c="foto"]')) atualizarSeletorCapa(); });
            form.addEventListener("change", e => { if (e.target.matches('input[type=file], [data-k="capa"], [data-c="foto"]')) setTimeout(atualizarSeletorCapa, 50); });
            atualizarSeletorCapa();
          }

          const add = form.querySelector('[data-add="produtos"]'); if (!add) return;
          add.insertAdjacentHTML("afterend", ' <button type="button" class="b claro mini" id="buscar">Buscar fotos e preços</button> <span class="aviso" id="buscar-st" role="status"></span>');
          const btn = form.querySelector("#buscar"), st = form.querySelector("#buscar-st");
          let ctrl = null;
          form._cancelar = () => { if (ctrl) { ctrl.abort(); ctrl = null; } };
          const rodar = async () => {
            if (ctrl) { ctrl.abort(); ctrl = null; btn.textContent = "Buscar fotos e preços"; return; }
            ctrl = new AbortController();
            btn.textContent = "Cancelar busca";
            try { await buscarInfo(form, st, ctrl.signal); }
            finally { ctrl = null; btn.textContent = "Buscar fotos e preços"; atualizarSeletorCapa(); }
          };
          btn.onclick = rodar;
          if (opc.buscar) rodar();
        },
        validar(o, novo) { if (!o.titulo) return "Dê um título à vitrine."; if (!o.id) return "Informe o endereço da vitrine (em Mais opções)."; if (!o.secao) return "Crie uma seção antes (aba Seções).";
          if (o.reels && !/instagram\.com\//i.test(o.reels)) return "O link do post precisa ser um endereço do Instagram.";
          if (novo && ([...SECOES.map(s => s.id), ...GRUPOS.map(g => g.id)].includes(o.id) || idReservado(o.id))) return "Esse endereço já é usado pelo site ou começa com loja-/comprar-. Mude o endereço em Mais opções.";
          const semLink = o.produtos.find(p => !/^https?:\/\//i.test(p.link || "")); if (semLink) return `A peça “${semLink.nome || "sem nome"}” precisa de um link começando com https://`; return ""; },
        preparar(o) {
          o.produtos.forEach(p => { if (p.preco == null) delete p.preco; if (!p.remarcado) delete p.remarcado; });
          o.cupons.forEach(c => { if (c.minimo == null || !(c.minimo > 0)) delete c.minimo; if (!c.remarcados) delete c.remarcados; });
          if (o.ordem == null) o.ordem = 0;
        }
      }, main);
    },

    secoes: async main => {
      let vitsCache = [];
      await telaLista({
        tabela: "secoes", titulo: "Seções", um: "Seção", ordem: "ordem.asc", sub: "As seções aparecem na página inicial e organizam as vitrines.",
        async aoCarregar(_, extra) {
          await carregarApoio();
          vitsCache = await banco.listar("vitrines", { ordem: "ordem.asc,criado_em.desc" }).catch(() => []);
          extra.innerHTML = `<p class="sub">Grupos juntam várias seções num cartão só (ex.: “Lives”, com uma seção por loja). <button class="linkb" id="vergrupos">Editar grupos</button></p>`;
          extra.querySelector("#vergrupos").onclick = () => telas.grupos(main);
        },
        editarCapa(s, desenhar) {
          const vs = vitsCache.filter(v => v.secao === s.id);
          const opcoes = vs.flatMap(v => [
            ...(v.capa ? [{ foto: v.capa, label: v.titulo }] : []),
            ...(v.produtos || []).filter(p => p.foto).map(p => ({ foto: p.foto, label: `${v.titulo} · ${p.nome || ""}` }))
          ]);
          const fallback = (opcoes[0] && opcoes[0].foto) || "";
          abrirEditorCapa({
            titulo: `Capa da seção “${s.titulo}”`,
            sub: "Aparece no cartão desta seção na página inicial. Sem capa, o site monta o mosaico com as capas dos posts.",
            atual: s.capa || "",
            fallback,
            pasta: "secoes",
            opcoes,
            async aoSalvar(capa) {
              await banco.atualizar("secoes", s.id, { capa });
              s.capa = capa;
              desenhar();
            }
          });
        },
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
        validar(o, novo) { if (!o.titulo) return "Dê um título à seção."; if (!o.id) return "Informe o endereço da seção."; if (o.link && !/^https?:\/\//i.test(o.link)) return "O link para outro site precisa começar com https://"; if (novo && (SECOES.some(s => s.id === o.id) || GRUPOS.some(g => g.id === o.id) || idReservado(o.id))) return "Esse endereço já existe ou é reservado pelo site (evite loja- e comprar-)."; return ""; },
        /* Garante apenas uma seção principal por vez */
        async aposSalvar(o, todas) {
          if (!o.destaque) return;
          const outras = todas.filter(s => s.id !== o.id && s.destaque);
          await Promise.all(outras.map(s => banco.atualizar("secoes", s.id, { destaque: false })));
        },
        async podeApagar(s) { const n = (await banco.listar("vitrines", { filtro: { secao: s.id } })).length; if (n) throw new Error(`Essa seção tem ${n} vitrine(s). Mova ou apague as vitrines antes.`); }
      }, main);
    },
    grupos: main => telaLista({
      tabela: "grupos", titulo: "Grupos de seções", um: "Grupo", ordem: "ordem.asc", sub: "Depois de criar o grupo, escolha-o em cada seção que faz parte dele (aba Seções).",
      voltar: { texto: "Voltar às seções", acao: () => telas.secoes(main) },
      resumo: g => ({ t: esc(g.titulo), d: esc(g.descricao || "#" + g.id) }),
      novo: l => ({ titulo: "", descricao: "", etiqueta: "", singular: "vitrine", plural: "vitrines", ordem: l.length + 1 }),
      defs: (l, novo) => [
        { k: "titulo", r: "Título", m: 6, dica: "Ex.: Lives" }, { k: "id", r: "Endereço do grupo", m: 6, fixo: !novo },
        { k: "descricao", r: "Descrição", m: 12, dica: "Ex.: Todas as lives, separadas por loja" },
        { k: "etiqueta", r: "Etiqueta", m: 3, dica: "Ex.: Live" }, { k: "singular", r: "Contagem (uma)", m: 3, dica: "live" }, { k: "plural", r: "Contagem (várias)", m: 3, dica: "lives" }, { k: "ordem", r: "Ordem", t: "numero", m: 3 }
      ],
      validar(o, novo) { if (!o.titulo) return "Dê um título ao grupo."; if (!o.id) return "Informe o endereço do grupo."; if (novo && (SECOES.some(s => s.id === o.id) || idReservado(o.id))) return "Esse endereço já existe ou é reservado pelo site."; return ""; }
    }, main),

    cupons: main => telaLista({
      tabela: "cupons_lojas", titulo: "Cupons", um: "Cupom", ordem: "ordem.asc", sub: "Aparecem em “Cupons do dia” na página inicial e na aba Cupons.",
      resumo: c => ({ foto: c.logo_url, t: esc(c.loja) + (c.ativo === false ? '<span class="tag av">Desativado</span>' : "") + (c.remarcados ? '<span class="tag">Acumula remarcados</span>' : ""), d: esc([c.codigo || "Sem código", c.regra, Number(c.minimo) > 0 ? `Mín. ${brl(c.minimo)}` : ""].filter(Boolean).join(" · ")) }),
      novo: l => ({ loja: "", codigo: "", regra: "", minimo: null, remarcados: false, link: "", logo_url: "", dominio: "", ordem: l.length + 1, ativo: true }),
      defs: () => [
        { k: "loja", r: "Loja", m: 6 }, { k: "codigo", r: "Código do cupom", m: 6, ajuda: "Deixe vazio quando o desconto já vem no link." },
        { k: "regra", r: "Regra do desconto", m: 8, dica: "Ex.: 25% off, somente através dos links", ajuda: "Se começar com a porcentagem (“25% off …”), o site destaca o número." },
        { k: "minimo", r: "Valor mínimo (R$)", t: "numero", m: 4, passo: "0.01", dica: "Sem mínimo", ajuda: "Peças abaixo desse valor não recebem o desconto no site." },
        { k: "remarcados", r: "Acumula em peças já remarcadas no site", t: "sim", m: 12 },
        { k: "link", r: "Link de afiliado da loja", m: 12, dica: "https://…", ajuda: "Ao tocar no cupom, a pessoa vai para esse link." },
        { k: "logo_url", r: "Logo da loja", t: "foto", m: 6, pasta: "logos" }, { k: "dominio", r: "Ou o site da loja", m: 6, dica: "Ex.: lojasrenner.com.br", ajuda: "Sem logo enviado, o site busca o ícone desse endereço." },
        { k: "ordem", r: "Ordem", t: "numero", m: 4 }, { k: "ativo", r: "Aparece no site", t: "sim", m: 8 }
      ],
      validar(o) { if (!o.loja) return "Informe a loja."; if (o.link && !/^https?:\/\//i.test(o.link)) return "O link precisa começar com https://"; return ""; },
      preparar(o) { if (o.minimo == null || !(o.minimo > 0)) o.minimo = null; }
    }, main),

    loja: main => telaLista({
      tabela: "desapega_pecas", titulo: "Loja (Desapego)", um: "Peça", ordem: "ordem.asc,criado_em.desc", sub: "Peças à venda. Cada uma é única: quando alguém compra, sai de venda sozinha.",
      resumo: p => { const res = p.status === "reservado" && p.reservado_ate && new Date(p.reservado_ate) > new Date(); return { foto: p.foto_url, t: esc(p.nome) + (p.status === "vendido" ? '<span class="tag on">Vendida</span>' : res ? '<span class="tag">Reservada</span>' : ""), d: `${brl(p.preco)}${p.tamanho ? " · Tam. " + esc(p.tamanho) : ""}${p.estado ? " · " + esc(p.estado) : ""}` }; },
      novo: l => ({ nome: "", preco: null, tamanho: "", estado: "", medidas: "", descricao: "", fotos: [], status: "disponivel", ordem: l.length + 1 }),
      defs: () => [
        { k: "nome", r: "Nome da peça", m: 8 }, { k: "preco", r: "Preço (R$)", t: "numero", m: 4, passo: "0.01" },
        { k: "fotos", r: "Fotos (a primeira é a principal; use ← → para reordenar)", t: "fotos", pasta: "desapega" },
        { k: "tamanho", r: "Tamanho", m: 3 }, { k: "estado", r: "Estado", m: 4, dica: "Ex.: Seminovo" }, { k: "medidas", r: "Medidas", m: 5, dica: "Ex.: Busto 92 cm · Comprimento 110 cm" },
        { k: "descricao", r: "Descrição", t: "area" },
        { k: "status", r: "Situação", t: "select", m: 6, op: [["disponivel", "Disponível"], ["reservado", "Reservada"], ["vendido", "Vendida"]] }, { k: "ordem", r: "Ordem", t: "numero", m: 6 }
      ],
      validar(o) { if (!o.nome) return "Dê um nome à peça."; if (!(o.preco > 0)) return "Informe o preço."; return ""; },
      preparar(o, orig) {
        o.foto_url = o.fotos[0] || "";
        if (o.status !== "reservado") o.reservado_ate = null;
        else if (orig && orig.status === "reservado" && orig.reservado_ate && new Date(orig.reservado_ate) > new Date()) o.reservado_ate = orig.reservado_ate;
        else o.reservado_ate = new Date(Date.now() + 30 * 60000).toISOString();
      }
    }, main),

    pedidos: async main => {
      main.innerHTML = `<div class="cab"><div><h2>Pedidos</h2><p class="sub">Compras feitas na loja. O pagamento é confirmado sozinho pelo PagBank.</p></div></div><div class="lista" id="lista"><p class="vazio">Carregando…</p></div>`;
      const lista = main.querySelector("#lista"), ST = [["pendente", "Aguardando pagamento"], ["pago", "Pago"], ["enviado", "Enviado"], ["cancelado", "Cancelado"]];
      let peds = [];
      try { peds = await banco.listar("pedidos", { ordem: "criado_em.desc", limite: 300 }); } catch (e) { lista.innerHTML = `<p class="vazio">Não foi possível carregar: ${esc(e.message)}</p>`; return; }
      lista.innerHTML = peds.length ? peds.map(p => `<div class="caixa pedido" data-id="${esc(p.id)}">
        <div class="l1"><b>${esc(p.peca_nome || "Peça")}</b><span>${brl(p.total)} <span class="tag ${p.status === "pago" || p.status === "enviado" ? "on" : ""}" data-tag>${esc((ST.find(s => s[0] === p.status) || [0, p.status])[1])}</span></span></div>
        <div class="sub">${esc(p.nome)} · ${esc(p.email)}${p.telefone ? " · " + esc(p.telefone) : ""} · ${dataHora(p.criado_em)}</div>
        <div class="sub">${p.entrega === "retirada" ? "Retirada" : `Envio (${brl(p.frete)}): ${esc([p.endereco, p.numero, p.complemento, p.bairro, p.cidade, p.uf].filter(Boolean).join(", "))} · CEP ${esc(p.cep)}`}</div>
        <div class="acoes"><select aria-label="Situação">${ST.map(([v, t]) => `<option value="${v}" ${v === p.status ? "selected" : ""}>${t}</option>`).join("")}</select><input type="text" placeholder="Código de rastreio" value="${esc(p.rastreio || "")}" aria-label="Código de rastreio"><button class="b claro mini" data-salva>Salvar</button><span class="aviso" role="status"></span></div></div>`).join("")
        : '<p class="vazio">Nenhum pedido ainda.</p>';
      lista.addEventListener("click", async e => {
        const b = e.target.closest("[data-salva]"); if (!b) return;
        const cx = b.closest(".pedido"), p = peds.find(x => x.id === cx.dataset.id), av = cx.querySelector(".aviso"), status = cx.querySelector("select").value;
        try {
          await banco.atualizar("pedidos", p.id, { status, rastreio: cx.querySelector("input").value.trim() });
          /* Manter a peça coerente com o pedido sem recolocar à venda uma peça já vendida em outro pedido */
          if (p.peca_id && status !== p.status) {
            if (status === "pago" || status === "enviado") await banco.atualizar("desapega_pecas", p.peca_id, { status: "vendido", reservado_ate: null });
            if (status === "cancelado") {
              const pecaAtual = (await banco.listar("desapega_pecas", { filtro: { id: p.peca_id }, limite: 1 }))[0];
              if (pecaAtual && (pecaAtual.status === "reservado" || p.status === "pago" || p.status === "enviado")) {
                await banco.atualizar("desapega_pecas", p.peca_id, { status: "disponivel", reservado_ate: null });
              }
            }
          }
          p.status = status;
          const tag = cx.querySelector("[data-tag]");
          if (tag) {
            tag.textContent = (ST.find(s => s[0] === status) || [0, status])[1];
            tag.className = "tag" + (status === "pago" || status === "enviado" ? " on" : "");
          }
          av.className = "aviso ok"; av.textContent = "Salvo";
        } catch (err) { av.className = "aviso erro"; av.textContent = err.message; }
      });
    },

    perfil: main => telaUnica({ tabela: "perfil", titulo: "Perfil", sub: "O topo do site: nome, foto, frase e redes sociais.", defs: [
      { k: "nome", r: "Nome", m: 6 }, { k: "iniciais", r: "Iniciais (desenho do topo)", m: 3, dica: "Ex.: FC" }, { k: "arroba", r: "@ do Instagram", m: 3, dica: "@seuperfil" },
      { k: "bio", r: "Frase de apresentação (igual ao Instagram)", t: "area", m: 12 },
      { k: "instagram", r: "Link do Instagram", m: 4, dica: "https://instagram.com/seuperfil" },
      { k: "tiktok", r: "Link do TikTok", m: 4, dica: "https://www.tiktok.com/@seuperfil" },
      { k: "youtube", r: "Link do YouTube", m: 4, dica: "https://www.youtube.com/@seuperfil" },
      { k: "foto_url", r: "Foto de perfil", t: "foto", m: 12, pasta: "perfil" },
      { k: "reels", r: "Reels em destaque na página inicial (um link por linha, opcional)", t: "lista" }
    ] }, main),

    ajustes: main => telaUnica({ tabela: "config", titulo: "Ajustes", sub: "Menu, busca e entrega da loja.", defs: [
      { k: "aba_rotulo", r: "Nome da 4ª aba do menu", m: 4, dica: "Looks", ajuda: "Leva à seção principal." },
      { k: "sugestoes", r: "Sugestões da busca (uma por linha)", t: "lista", m: 8 },
      { k: "origem_texto", r: "Cidade de onde saem os envios", m: 6 }, { k: "origem_cep", r: "CEP de origem", m: 6, ajuda: "Usado para cotar o SEDEX." },
      { k: "frete_envio", r: "Frete fixo de reserva (R$)", t: "numero", m: 6, passo: "0.01", ajuda: "Vale quando a cotação automática falhar e o estado não estiver na tabela." },
      { k: "retirada_ativa", r: "Oferecer retirada em mãos", t: "sim", m: 6 }, { k: "retirada_texto", r: "Explicação da retirada", m: 12 },
      { k: "frete_tabela", r: "Tabela de frete por estado (reserva)", t: "linhas", novo: "Faixa", cols: [{ k: "uf", r: "Estados", m: 5, dica: "Ex.: SP MG ES" }, { k: "valor", r: "Valor (R$)", t: "numero", m: 3, passo: "0.01" }, { k: "prazo", r: "Prazo", m: 4, dica: "Ex.: 3 dias úteis" }] },
      { t: "grupo", r: "Dimensões do pacote (cotação SEDEX)", campos: [
        { k: "pacote_altura", r: "Altura (cm)", t: "numero", m: 3, passo: "1" },
        { k: "pacote_largura", r: "Largura (cm)", t: "numero", m: 3, passo: "1" },
        { k: "pacote_comprimento", r: "Comprimento (cm)", t: "numero", m: 3, passo: "1" },
        { k: "pacote_peso", r: "Peso (kg)", t: "numero", m: 3, passo: "0.05" }
      ] }
    ], aoCarregarLinha: l => {
      const p = l.pacote || {};
      return { ...l, pacote_altura: p.altura ?? 8, pacote_largura: p.largura ?? 25, pacote_comprimento: p.comprimento ?? 30, pacote_peso: p.peso ?? 0.5 };
    }, preparar: o => {
      o.pacote = {
        altura: o.pacote_altura || 8,
        largura: o.pacote_largura || 25,
        comprimento: o.pacote_comprimento || 30,
        peso: o.pacote_peso || 0.5
      };
      delete o.pacote_altura; delete o.pacote_largura; delete o.pacote_comprimento; delete o.pacote_peso;
    }, extra: demo ? `<div class="caixa"><h3>Modo demonstração</h3><p class="sub">Tudo o que você editar aqui fica só neste navegador. Para voltar aos dados de exemplo:</p><p><button class="b perigo" id="zerar" type="button">Apagar minhas edições de teste</button></p></div>` : "" }, main)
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
    const LIMITE_STATS = 20000;
    let l; try { l = await banco.listar(tipo, { filtro: { criado_em: ["gte", new Date(Date.now() - periodo * 864e5).toISOString()] }, ordem: "criado_em.desc", limite: LIMITE_STATS }); } catch (e) { cx.innerHTML = `<p class="vazio">Não foi possível carregar: ${esc(e.message)}</p>`; return; }
    /* barras por dia (toque ou passe o mouse para ver o número do dia) */
    const dias = []; for (let i = periodo - 1; i >= 0; i--) dias.push(new Date(Date.now() - i * 864e5).toLocaleDateString("sv"));
    const porDia = Object.fromEntries(dias.map(d => [d, 0])); l.forEach(x => { const d = new Date(x.criado_em).toLocaleDateString("sv"); if (d in porDia) porDia[d]++; });
    const mx = Math.max(1, ...Object.values(porDia));
    const avisoLimite = l.length >= LIMITE_STATS ? `<p class="nota">Exibindo os ${LIMITE_STATS.toLocaleString("pt-BR")} registros mais recentes do período. Use um período menor para números exatos.</p>` : "";
    const grafico = `<div class="caixa"><div class="cab"><h3>Por dia</h3><span class="sub" id="dia-detalhe">Toque numa barra para ver o dia</span></div><div class="dias" role="img" aria-label="${tipo} por dia">${dias.map(d => `<button type="button" style="height:${Math.round(porDia[d] / mx * 100)}%" data-info="${d.slice(8)}/${d.slice(5, 7)}: ${porDia[d]}" title="${d.slice(8)}/${d.slice(5, 7)}: ${porDia[d]}" aria-label="${d.slice(8)}/${d.slice(5, 7)}: ${porDia[d]}"></button>`).join("")}</div><div class="dias-l"><span>${dias[0].slice(8)}/${dias[0].slice(5, 7)}</span><span>hoje</span></div></div>`;
    if (tipo === "cliques") {
      const vits = await banco.listar("vitrines").catch(() => []), nomeV = id => (vits.find(v => v.id === id) || {}).titulo || id;
      cx.innerHTML = `${avisoLimite}<div class="nums"><div class="num"><b>${l.length}</b><span>Cliques</span></div><div class="num"><b>${l.filter(x => x.alvo === "produto").length}</b><span>Em produtos</span></div><div class="num"><b>${l.filter(x => x.alvo === "cupom").length}</b><span>Cupons copiados</span></div><div class="num"><b>${l.filter(x => x.alvo === "loja").length}</b><span>Idas à loja</span></div></div>
        ${grafico}<div class="duas">${rank("Produtos mais clicados", contar(l.filter(x => x.alvo === "produto"), x => x.nome))}${rank("Lojas", contar(l, x => x.loja))}${rank("Cupons copiados", contar(l.filter(x => x.alvo === "cupom"), x => [x.loja, x.nome].filter(Boolean).join(" · ")))}${rank("Vitrines", contar(l.filter(x => x.vitrine_id), x => nomeV(x.vitrine_id)))}</div>`;
    } else {
      const unicos = new Set(l.map(x => x.visitante)).size;
      cx.innerHTML = `${avisoLimite}<div class="nums"><div class="num"><b>${unicos}</b><span>Pessoas</span></div><div class="num"><b>${l.length}</b><span>Páginas vistas</span></div><div class="num"><b>${unicos ? (l.length / unicos).toFixed(1).replace(".", ",") : "0"}</b><span>Páginas por pessoa</span></div></div>
        ${grafico}<div class="duas">${rank("Páginas mais vistas", contar(l, x => x.pagina))}${rank("De onde vieram", contar(l, x => x.origem || "Direto / não identificado"))}${rank("Aparelho", contar(l, x => x.aparelho))}</div>`;
    }
    const det = cx.querySelector("#dia-detalhe"), bars = cx.querySelector(".dias");
    if (det && bars) {
      const mostrar = e => { const b = e.target.closest("button[data-info]"); if (b) det.textContent = b.dataset.info; };
      bars.addEventListener("click", mostrar);
      bars.addEventListener("mouseover", mostrar);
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
  function entrar(avisoInicial = "") {
    raiz.innerHTML = `<form class="entrar" novalidate><h1>Painel</h1>
      <div class="cp"><label for="em">E-mail</label><input id="em" type="email" autocomplete="username" required></div>
      <div class="cp"><label for="se">Senha</label><input id="se" type="password" autocomplete="current-password" required></div>
      <button class="b" type="submit" style="justify-content:center">Entrar</button><p class="aviso erro" role="alert">${esc(avisoInicial)}</p></form>`;
    const f = raiz.querySelector("form");
    f.addEventListener("submit", async e => {
      e.preventDefault(); const b = f.querySelector("button"), av = f.querySelector(".aviso");
      b.disabled = true; av.textContent = "";
      try {
        await banco.entrar(f.querySelector("#em").value.trim(), f.querySelector("#se").value);
        const ok = await banco.ehAdmin();
        if (!ok) { banco.sair(); throw new Error("Esse e-mail não está liberado como administrador na tabela admins do Supabase."); }
        moldura();
      }
      catch (err) { av.textContent = err.message; b.disabled = false; }
    });
  }
  window.addEventListener("vitrine:sessao-expirada", () => entrar("Sua sessão expirou. Entre novamente."));
  window.Vitrine.lerMensagem = lerMensagem;
  if (banco.sessao()) {
    banco.ehAdmin().then(ok => ok ? moldura() : (banco.sair(), entrar("Esse e-mail não tem permissão de administrador.")))
      .catch(() => banco.sessao() ? moldura() : entrar("Sua sessão expirou. Entre novamente."));
  } else {
    entrar();
  }
})();
