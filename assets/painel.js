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
      case "grupo": return `<details class="cp m12 grupo"><summary>${esc(d.r)}</summary><div class="campos">${d.campos.map(c => campoHTML(c, (v || {})[c.k])).join("")}</div></details>`;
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
  /* Campos de dentro dos grupos recolhidos contam como campos normais */
  const plano = defs => defs.flatMap(d => d.t === "grupo" ? plano(d.campos) : [d]);
  function lerForm(form, defs) {
    const o = {};
    plano(defs).forEach(d => {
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
      if (add) { const d = plano(defs).find(x => x.k === add.dataset.add); form.querySelector(`[data-linhas="${d.k}"]`).insertAdjacentHTML("beforeend", linhaHTML(d)); const n = form.querySelector(`[data-linhas="${d.k}"] > .linha:last-child input`); if (n) n.focus(); return; }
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
    const carregar = async () => { try { linhas = await banco.listar(def.tabela, { ordem: def.ordem }); def.linhas = linhas;
      if (def.aoCarregar) await def.aoCarregar(linhas, main.querySelector("#extra"), desenhar, (l, o) => editar(def, { ...def.novo(linhas), ...l }, true, main, () => telaLista(def, main), o));
      desenhar(); } catch (e) { lista.innerHTML = `<p class="vazio">Não foi possível carregar: ${esc(e.message)}</p>`; } };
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
  function editar(def, linha, novo, main, voltar, opc = {}) {
    const defs = def.defs(linha, novo);
    main.innerHTML = `<div class="cab"><div><h2>${novo ? "Novo: " : "Editar: "}${esc(def.um.toLowerCase())}</h2></div><button class="b claro" id="canc">← Voltar sem salvar</button></div>
    <form class="ed" novalidate><div class="campos">${defs.map(d => campoHTML(d, d.t === "grupo" ? linha : linha[d.k])).join("")}</div>
    <div class="rodape-f"><button class="b" type="submit">Salvar</button><p class="aviso" role="status"></p></div></form>`;
    const form = main.querySelector("form"), aviso = form.querySelector(".aviso");
    ligarForm(form, defs);
    if (opc.nota) form.insertAdjacentHTML("afterbegin", `<p class="nota">${esc(opc.nota)}</p>`);
    if (def.aposAbrir) def.aposAbrir(form, linha, novo, opc);
    main.querySelector("#canc").onclick = voltar;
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

  /* ====================== mensagem do Reels -> vitrine ====================== */
  const hojeISO = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const semEmoji = t => String(t).replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}]/gu, "").replace(/\s+/g, " ").trim();
  const ehLink = t => /^https?:\/\/\S+$/i.test(String(t).trim());
  const semAcento = t => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const CATEGORIAS = [
    [/sandali|tenis|sapat|bota|scarpin|rasteir|tamanco|mule|chinel|papete|sapatilha|mocassim/, "Calçados"],
    [/bolsa|cinto|brinco|colar|oculos|pulseira|anel|carteira|chapeu|bone|lenco|mochila|relogio/, "Acessórios"],
    [/batom|perfume|serum|hidratante|shampoo|esmalte|maquiagem|protetor solar/, "Beleza"]
  ];
  const LOJAS_COMUNS = ["Renner", "Riachuelo", "C&A", "Farm", "Dress To", "Live", "Animale", "Fábula", "Off Premium", "Le Lis", "ZZ Mall", "Shein", "Shopee", "Amazon"];
  /* Lê a mensagem que a automação do Instagram envia e devolve os dados de uma vitrine:
     título, link do Reels, loja, data, cupons e peças (nome numa linha, link na linha de baixo). */
  function lerMensagem(texto, lojasConhecidas = []) {
    const linhas = String(texto || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const r = { titulo: "", reels: "", loja: "", publicado_em: hojeISO(), cupons: [], produtos: [], nota: "" };
    const usada = new Set();
    const iIg = linhas.findIndex(l => /instagram\.com\/(?:[^/\s]+\/)?(?:reel|reels|p|tv)\//i.test(l));
    if (iIg >= 0) { const m = linhas[iIg].match(/instagram\.com\/(?:[^/\s]+\/)?(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i); r.reels = `https://www.instagram.com/${m[1].toLowerCase() === "p" ? "p" : "reel"}/${m[2]}/`; usada.add(iIg); }
    /* tudo depois de "MAIS OFERTAS" são os grupos de WhatsApp, não peças */
    const corte = linhas.findIndex(l => /mais ofertas/i.test(l)), fim = corte >= 0 ? corte : linhas.length;
    let primeiraPeca = fim;
    for (let i = 0; i < fim - 1; i++) {
      const l = linhas[i], prox = linhas[i + 1];
      if (usada.has(i) || ehLink(l) || !ehLink(prox) || /instagram\.com|whatsapp\.com|wa\.me|wa\.link|t\.me\//i.test(prox)) continue;
      let nome = semEmoji(l).replace(/^[-–•*:\s]+/, ""), nota = "";
      const m = nome.match(/^(.+?)[\s,;-]+((?:uso|usei|usando|estou com|ideal|veste|tam(?:anho)?\.?)\s+.+)$/i);
      if (m) { nome = m[1].trim(); nota = m[2].charAt(0).toUpperCase() + m[2].slice(1); }
      if (!nome) continue;
      const cat = (CATEGORIAS.find(([re]) => re.test(semAcento(nome))) || [0, "Roupas"])[1];
      r.produtos.push({ nome, link: prox, foto: "", preco: null, nota, loja: "", cat });
      usada.add(i); usada.add(i + 1); primeiraPeca = Math.min(primeiraPeca, i);
    }
    const pareceCupom = l => /\d+\s*%|cupom|c[oó]digo|voucher|frete gr[aá]tis|cashback/i.test(l);
    const saudacao = l => /^(o+i+e*|ol[aá]|hey|e a[ií])\b|peguei|seguem?\b|aqui est/i.test(semEmoji(l));
    /* título: a primeira linha de texto antes das peças que não é saudação, cupom nem link */
    const iTit = linhas.findIndex((l, i) => i < primeiraPeca && !usada.has(i) && !ehLink(l) && !pareceCupom(l) && !saudacao(l) && semEmoji(l));
    let titulo = iTit >= 0 ? semEmoji(linhas[iTit]) : "";
    if (iTit >= 0) usada.add(iTit);
    const dm = titulo.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
    if (dm) {
      const hoje = new Date(); let ano = dm[3] ? (+dm[3] < 100 ? 2000 + +dm[3] : +dm[3]) : hoje.getFullYear();
      let d = new Date(ano, +dm[2] - 1, +dm[1], 12);
      if (!dm[3] && d - hoje > 2 * 864e5) d = new Date(ano - 1, +dm[2] - 1, +dm[1], 12); /* 30/12 lido em janeiro é do ano passado */
      if (!isNaN(d)) r.publicado_em = hojeISO(d);
      titulo = titulo.replace(dm[0], "").replace(/[\s\-–|,·:]+$/, "").trim();
    }
    titulo = titulo.replace(/^reels?\b[\s:–-]*/i, "").trim();
    const [a, m, d] = r.publicado_em.split("-");
    r.titulo = titulo ? titulo.charAt(0).toUpperCase() + titulo.slice(1) : `Reels ${d}/${m}`;
    /* loja: a primeira loja conhecida citada no título ou no cupom */
    const cupons = linhas.filter((l, i) => i < fim && !usada.has(i) && !ehLink(l) && pareceCupom(l));
    const onde = semAcento([linhas[iTit] || "", ...cupons].join(" ")).replace(/\brchlo\b/g, "riachuelo").replace(/\bcea\b/g, "c&a");
    const lojas = [...new Set([...lojasConhecidas, ...LOJAS_COMUNS])].filter(Boolean);
    r.loja = lojas.map(l => [l, onde.search(new RegExp("(^|[^a-z0-9])" + semAcento(l).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "([^a-z0-9]|$)"))]).filter(x => x[1] >= 0).sort((x, y) => x[1] - y[1]).map(x => x[0])[0] || "";
    cupons.forEach(l => {
      const t = semEmoji(l), mc = t.match(/(?:cupom|c[oó]digo|voucher)\s*:?\s*(\S+)/i);
      const codigo = mc && /^[A-Z0-9]{3,20}$/.test(mc[1]) ? mc[1] : "";
      let regra = (codigo ? t.replace(mc[0], " ") : t).replace(/\s*\|\s*/g, ", ").replace(/\s+/g, " ").replace(/^[\s,]+|[\s,]+$/g, "").toLowerCase();
      regra = (regra.charAt(0).toUpperCase() + regra.slice(1)).replace(/\br\$/g, "R$");
      if (regra || codigo) r.cupons.push({ loja: r.loja, regra, codigo });
      if (/s[oó] hoje|\bhoje\b|at[eé] amanh[aã]|[uú]ltim[oa]s? (horas|dias?)|rel[aâ]mpago/i.test(t)) r.nota = `Atenção: o cupom desta mensagem parece ser por tempo limitado (“${t}”). Troque ou apague o cupom quando a promoção acabar.`;
    });
    return r;
  }
  /* Preenche foto e preço (e a loja, se faltar) das peças que têm link, lendo a página da loja */
  async function buscarInfo(form, st) {
    const campo = (l, k) => l.querySelector(`[data-c="${k}"]`);
    const alvo = [...form.querySelectorAll('[data-linhas="produtos"] > .linha')].filter(l => /^https:\/\//i.test(campo(l, "link").value.trim()) && (!campo(l, "foto").value.trim() || !campo(l, "preco").value));
    st.className = "aviso";
    if (!alvo.length) { st.textContent = "Todas as peças com link já têm foto e preço."; return; }
    const lojaV = form.querySelector('[data-k="loja"]');
    let ok = 0, falhas = 0, motivo = "";
    for (const [i, l] of alvo.entries()) {
      st.textContent = `Buscando fotos e preços… ${i + 1} de ${alvo.length}`;
      try {
        const r = await banco.funcaoAdmin("produto-info", { url: campo(l, "link").value.trim() });
        if (r.foto && !campo(l, "foto").value.trim()) { campo(l, "foto").value = r.foto; const im = campo(l, "foto").closest(".foto-l").querySelector("img"); im.referrerPolicy = "no-referrer"; im.src = r.foto; }
        if (r.preco && !campo(l, "preco").value) campo(l, "preco").value = r.preco;
        if (r.titulo && !campo(l, "nome").value.trim()) campo(l, "nome").value = r.titulo;
        if (r.loja) { if (lojaV && !lojaV.value.trim()) lojaV.value = r.loja; else if (lojaV && semAcento(lojaV.value) !== semAcento(r.loja) && !campo(l, "loja").value.trim()) campo(l, "loja").value = r.loja; }
        (r.foto || r.preco) ? ok++ : falhas++;
      } catch (e) { falhas++; motivo = e.message; }
    }
    st.className = falhas && !ok ? "aviso erro" : "aviso ok";
    st.textContent = `${ok} de ${alvo.length} ${alvo.length === 1 ? "peça preenchida" : "peças preenchidas"}.` + (falhas ? ` ${falhas === 1 ? "Uma não deu certo" : falhas + " não deram certo"}${motivo ? ` (${motivo})` : ""}; preencha a foto à mão.` : " Confira e salve.");
  }

  /* ====================== as abas ====================== */
  let SECOES = [], GRUPOS = [];
  const carregarApoio = async () => { [SECOES, GRUPOS] = await Promise.all([banco.listar("secoes", { ordem: "ordem.asc" }), banco.listar("grupos", { ordem: "ordem.asc" }).catch(() => [])]); };
  const TIPOS = ["Reels", "Story", "Live", "Provador", "Post", "Achados", "Vitrine"];
  let filtroSecao = "";

  const telas = {
    vitrines: main => telaLista({
      tabela: "vitrines", titulo: "Vitrines", um: "Vitrine", ordem: "ordem.asc,criado_em.desc",
      sub: "Cada vitrine é um Reels (ou live, ou lista de achados) com as peças e os links.",
      async aoCarregar(linhas, extra, desenhar, abrirNovo) {
        await carregarApoio();
        const lojas = (await banco.listar("cupons_lojas").catch(() => [])).map(c => c.loja);
        extra.innerHTML = `<div class="caixa colar">
            <h3>Novo Reels: cole a mensagem</h3>
            <p class="sub">Cole a mensagem que a automação manda com os links das peças. Se quiser, escreva o título na primeira linha e o link do Reels na segunda.</p>
            <textarea id="msg" rows="6" aria-label="Mensagem com os links das peças" placeholder="Reel Renner brilho além das festas 30/11&#10;https://www.instagram.com/reel/…&#10;&#10;📌 Vestido curto acetinado ideal G&#10;https://…"></textarea>
            <div class="filtros"><button class="b" id="lermsg" type="button">Montar a vitrine</button><span class="aviso erro" id="msgerro" role="alert"></span></div>
          </div>
          <div class="filtros"><span class="rotulo">Seção</span><select id="fsec" class="sel"><option value="">Todas (${linhas.length})</option>${SECOES.filter(s => !s.link).map(s => `<option value="${esc(s.id)}" ${s.id === filtroSecao ? "selected" : ""}>${esc(s.titulo)} (${linhas.filter(v => v.secao === s.id).length})</option>`).join("")}</select></div>`;
        extra.querySelector("#fsec").onchange = e => { filtroSecao = e.target.value; desenhar(); };
        extra.querySelector("#lermsg").onclick = () => {
          const r = lerMensagem(extra.querySelector("#msg").value, lojas);
          if (!r.produtos.length) { extra.querySelector("#msgerro").textContent = "Não achei nenhuma peça com link nessa mensagem. Cada peça precisa do nome numa linha e do link na linha de baixo."; return; }
          const { nota, ...vitrine } = r;
          abrirNovo(vitrine, { buscar: true, nota });
        };
      },
      filtrar: v => !filtroSecao || v.secao === filtroSecao,
      resumo: v => ({ foto: v.capa || ((v.produtos || []).find(p => p.foto) || {}).foto, t: esc(v.titulo) + (v.visivel === false ? '<span class="tag av">Oculta</span>' : "") + (v.destaque ? '<span class="tag on">Destaque</span>' : ""),
        d: esc([(SECOES.find(s => s.id === v.secao) || {}).titulo || v.secao, v.loja].filter(Boolean).join(" · ")) + ` · ${(v.produtos || []).length} peças` }),
      novo: () => ({ secao: filtroSecao || (SECOES.find(s => s.destaque) || SECOES.find(s => !s.link) || {}).id || "", titulo: "", tipo: "Reels", loja: "", capa: "", reels: "", destaque: false, visivel: true, ordem: 0, cupons: [], produtos: [], publicado_em: hojeISO() }),
      defs: (l, novo) => [
        { k: "titulo", r: "Título", m: 8, dica: "Ex.: Renner brilho além das festas" },
        { k: "publicado_em", r: "Data do post", t: "data", m: 4 },
        { k: "reels", r: "Link do Reels (ou do post) no Instagram", m: 8, dica: "https://www.instagram.com/reel/…" },
        { k: "loja", r: "Loja", m: 4, dica: "Ex.: Renner ou Várias lojas" },
        { k: "secao", r: "Seção", t: "select", m: 6, op: () => SECOES.filter(s => !s.link).map(s => [s.id, s.titulo]) },
        { k: "capa", r: "Foto de capa (opcional)", t: "foto", m: 6, pasta: "capas", ajuda: "Uma foto ou um print do Reels. Sem capa, o site usa a foto da primeira peça." },
        { k: "produtos", r: "Peças", t: "linhas", novo: "Peça", ajuda: "Nome e link de cada peça. Foto e preço são buscados na página da loja.", cols: [
          { k: "nome", r: "Nome", m: 6 }, { k: "link", r: "Link", m: 6, dica: "https://…" },
          { k: "foto", r: "Foto", t: "foto", m: 6, pasta: "produtos" }, { k: "preco", r: "Preço (R$)", t: "numero", m: 2, passo: "0.01" }, { k: "nota", r: "Observação", m: 4, dica: "Ex.: Uso P" },
          { k: "loja", r: "Loja (se for outra)", m: 6 }, { k: "cat", r: "Categoria", m: 6, dica: "Roupas, Calçados, Acessórios…" }] },
        { k: "cupons", r: "Cupons deste Reels", t: "linhas", novo: "Cupom", cols: [{ k: "loja", r: "Loja", m: 4 }, { k: "regra", r: "Regra", m: 5, dica: "Ex.: 30% off sem mínimo" }, { k: "codigo", r: "Código", m: 3, dica: "Vazio = desconto no link" }] },
        { t: "grupo", r: "Mais opções", campos: [
          { k: "id", r: "Endereço da vitrine", m: 6, fixo: !novo, ajuda: novo ? "Vira o link: seusite.com.br/#endereco. Se deixar vazio, é criado a partir do título." : "O endereço não muda depois de criado, para não quebrar links já divulgados." },
          { k: "tipo", r: "Tipo", t: "select", m: 3, op: TIPOS }, { k: "ordem", r: "Ordem", t: "numero", m: 3, ajuda: "Menor aparece primeiro." },
          { k: "visivel", r: "Aparece no site", t: "sim", m: 6 }, { k: "destaque", r: "Marcar como destaque", t: "sim", m: 6 }] }
      ],
      /* Botão para buscar foto e preço das peças na página da loja */
      aposAbrir(form, linha, novo, opc) {
        const add = form.querySelector('[data-add="produtos"]'); if (!add) return;
        add.insertAdjacentHTML("afterend", ' <button type="button" class="b claro mini" id="buscar">Buscar fotos e preços</button> <span class="aviso" id="buscar-st" role="status"></span>');
        const btn = form.querySelector("#buscar"), st = form.querySelector("#buscar-st");
        const rodar = async () => { btn.disabled = true; try { await buscarInfo(form, st); } finally { btn.disabled = false; } };
        btn.onclick = rodar;
        if (opc.buscar) rodar();
      },
      validar(o, novo) { if (!o.titulo) return "Dê um título à vitrine."; if (!o.id) return "Informe o endereço da vitrine (em Mais opções)."; if (!o.secao) return "Crie uma seção antes (aba Seções).";
        if (o.reels && !/instagram\.com\//i.test(o.reels)) return "O link do Reels precisa ser um endereço do Instagram.";
        if (novo && [...SECOES.map(s => s.id), ...GRUPOS.map(g => g.id), "cupons", "busca"].includes(o.id)) return "Esse endereço já é usado por uma seção. Mude o endereço em Mais opções.";
        const semLink = o.produtos.find(p => !/^https?:\/\//i.test(p.link || "")); if (semLink) return `A peça “${semLink.nome || "sem nome"}” precisa de um link começando com https://`; return ""; },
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
  window.Vitrine.lerMensagem = lerMensagem;
  banco.sessao() ? moldura() : entrar();
})();
