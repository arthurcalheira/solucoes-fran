/* Camada de dados, usada pelo site e pelo painel.
   - Com Supabase configurado: lê e grava no banco (REST), faz login e envia fotos.
   - Sem configuração: modo demonstração, tudo fica no localStorage deste navegador. */
(() => {
  "use strict";
  const CFG = Object.assign({ supabaseUrl: "", supabaseKey: "", secaoLoja: "desapega" }, window.VITRINE_CONFIG || {});
  CFG.supabaseUrl = String(CFG.supabaseUrl || "").replace(/\/+$/, "");
  const demo = !CFG.supabaseUrl || !CFG.supabaseKey;
  const CHAVE_LOCAL = "vitrine-demo-v2", CHAVE_SESSAO = "vitrine-sessao";

  const novoId = () => (crypto.randomUUID ? crypto.randomUUID() : "id-" + Date.now() + "-" + String(Math.random()).slice(2, 10));
  const cmp = (a, b) => (a == null && b == null) ? 0 : a == null ? 1 : b == null ? -1 : (typeof a === "number" && typeof b === "number") ? a - b : String(a).localeCompare(String(b));
  function ordenar(linhas, ordem) {
    const regras = String(ordem || "").split(",").filter(Boolean).map(r => r.split("."));
    return [...linhas].sort((x, y) => { for (const [c, d] of regras) { const k = cmp(x[c], y[c]); if (k) return d === "desc" ? -k : k; } return 0; });
  }

  /* ---------------- Modo demonstração ---------------- */
  let mem = null;
  function local() {
    if (mem) return mem;
    try { const s = localStorage.getItem(CHAVE_LOCAL); if (s) return (mem = JSON.parse(s)); } catch {}
    return (mem = window.VITRINE_DEMO ? window.VITRINE_DEMO() : {});
  }
  function gravarLocal() { try { localStorage.setItem(CHAVE_LOCAL, JSON.stringify(mem)); } catch {} }
  const tabelaLocal = t => (local()[t] ||= []);

  async function cepInfo(cep) {
    const d = String(cep || "").replace(/\D/g, "");
    if (d.length !== 8) return null;
    try { const r = await fetch(`https://viacep.com.br/ws/${d}/json/`); const j = await r.json(); return j.erro ? null : { ...j, cep8: d }; } catch { return null; }
  }
  function freteDaTabela(cfg, uf) {
    const linha = (Array.isArray(cfg.frete_tabela) ? cfg.frete_tabela : []).find(l => String(l.uf || "").toUpperCase().split(/[\s,;]+/).includes(String(uf || "").toUpperCase()));
    const vLinha = linha && linha.valor !== "" && linha.valor != null ? Number(linha.valor) : NaN;
    if (linha && Number.isFinite(vLinha) && vLinha >= 0) return { valor: vLinha, prazo: linha.prazo || "" };
    const vFixo = cfg.frete_envio !== "" && cfg.frete_envio != null ? Number(cfg.frete_envio) : NaN;
    return Number.isFinite(vFixo) && vFixo >= 0 ? { valor: vFixo, prazo: "" } : null;
  }
  const funcoesLocais = {
    async frete({ cep }) {
      const cfg = tabelaLocal("config")[0] || {};
      const e = await cepInfo(cep);
      const uf = e ? e.uf : "";
      const f = freteDaTabela(cfg, uf);
      if (!f) throw new Error("Não foi possível calcular o frete agora.");
      return { valor: f.valor, prazo: f.prazo, cidade: e ? e.localidade : "seu endereço", uf: uf || "BR" };
    },
    async checkout(d) {
      const p = tabelaLocal("desapega_pecas").find(x => x.id === d.peca_id);
      const livre = p && p.status !== "vendido" && !(p.status === "reservado" && p.reservado_ate && new Date(p.reservado_ate) > new Date());
      if (!livre) throw new Error("Essa peça não está mais disponível.");
      let frete = 0;
      if (d.entrega === "envio") frete = (await funcoesLocais.frete({ cep: d.cep })).valor;
      p.status = "reservado"; p.reservado_ate = new Date(Date.now() + 30 * 60000).toISOString();
      const pedido = { id: novoId(), peca_id: p.id, peca_nome: p.nome, nome: d.nome, email: d.email, telefone: d.telefone || "", entrega: d.entrega,
        cep: d.cep || "", endereco: d.endereco || "", numero: d.numero || "", complemento: d.complemento || "", bairro: d.bairro || "", cidade: d.cidade || "", uf: d.uf || "",
        valor_peca: Number(p.preco), frete, total: Number(p.preco) + frete, status: "pendente", criado_em: new Date().toISOString() };
      tabelaLocal("pedidos").push(pedido); gravarLocal();
      return { url: location.href.split("#")[0] + "#compra-pendente", pedido: pedido.id };
    }
  };

  /* ---------------- Supabase ---------------- */
  let sessao = null;
  try { sessao = JSON.parse(localStorage.getItem(CHAVE_SESSAO) || "null"); } catch {}
  const guardarSessao = s => { sessao = s; try { s ? localStorage.setItem(CHAVE_SESSAO, JSON.stringify(s)) : localStorage.removeItem(CHAVE_SESSAO); } catch {} };
  const chaveEhJwt = /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\./.test(CFG.supabaseKey);
  /* Chaves sb_publishable_ não são JWT: só envia Authorization quando há sessão logada ou chave anon JWT legada */
  const cab = (extra, anonimo) => {
    const h = { apikey: CFG.supabaseKey, ...extra };
    const token = (!anonimo && sessao && sessao.access_token) || (chaveEhJwt ? CFG.supabaseKey : "");
    if (token) h.Authorization = "Bearer " + token;
    return h;
  };
  async function renovar() {
    if (!sessao || !sessao.refresh_token) return false;
    const r = await fetch(`${CFG.supabaseUrl}/auth/v1/token?grant_type=refresh_token`, { method: "POST", headers: { apikey: CFG.supabaseKey, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: sessao.refresh_token }) });
    if (!r.ok) {
      guardarSessao(null);
      try { window.dispatchEvent(new CustomEvent("vitrine:sessao-expirada")); } catch {}
      return false;
    }
    const j = await r.json(); guardarSessao({ access_token: j.access_token, refresh_token: j.refresh_token, email: j.user && j.user.email }); return true;
  }
  async function pedir(caminho, opc = {}, anonimo = false) {
    const fazer = () => fetch(CFG.supabaseUrl + caminho, { ...opc, headers: cab(opc.headers, anonimo) });
    let r = await fazer();
    if (r.status === 401 && !anonimo && sessao && await renovar()) r = await fazer();
    if (!r.ok) { const j = await r.json().catch(() => ({})); const e = new Error(j.message || j.msg || j.error_description || j.erro || j.mensagem || ("Erro " + r.status)); e.status = r.status; throw e; }
    return r.status === 204 ? null : r.json().catch(() => null);
  }
  const filtroQS = f => Object.entries(f || {}).map(([k, v]) => `&${encodeURIComponent(k)}=${Array.isArray(v) ? v[0] + "." + encodeURIComponent(v[1]) : "eq." + encodeURIComponent(v)}`).join("");

  /* ---------------- API única ---------------- */
  const banco = {
    /* listar("vitrines", { ordem: "ordem.asc,criado_em.desc", filtro: { ativo: true }, limite: 500 })
       filtro aceita valor simples (igual) ou ["gte", valor] */
    async listar(tabela, { ordem = "", filtro = null, limite = 0, publico = false } = {}) {
      if (demo) {
        let l = tabelaLocal(tabela).filter(x => Object.entries(filtro || {}).every(([k, v]) => Array.isArray(v) ? (v[0] === "gte" ? String(x[k]) >= String(v[1]) : true) : x[k] === v));
        l = ordenar(l, ordem); return JSON.parse(JSON.stringify(limite ? l.slice(0, limite) : l));
      }
      /* O Supabase devolve no máximo 1000 linhas por pedido: busca em páginas até acabar (ou até o limite) */
      const PAG = 1000, teto = limite || 50000, tudo = [];
      while (tudo.length < teto) {
        const n = Math.min(PAG, teto - tudo.length);
        const l = await pedir(`/rest/v1/${tabela}?select=*${filtroQS(filtro)}${ordem ? "&order=" + ordem : ""}&limit=${n}&offset=${tudo.length}`, {}, publico);
        tudo.push(...(l || []));
        if (!l || l.length < n) break;
      }
      return tudo;
    },
    async salvar(tabela, linha) {
      const l = { ...linha }; if (l.id == null || l.id === "") l.id = novoId();
      if (demo) { const t = tabelaLocal(tabela), i = t.findIndex(x => x.id === l.id); if (i >= 0) t[i] = { ...t[i], ...l }; else t.push({ criado_em: new Date().toISOString(), ...l }); gravarLocal(); return l; }
      const r = await pedir(`/rest/v1/${tabela}?on_conflict=id`, { method: "POST", headers: { "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=representation" }, body: JSON.stringify(l) });
      return (r && r[0]) || l;
    },
    /* Altera só alguns campos de um registro que já existe */
    async atualizar(tabela, id, campos) {
      if (demo) { const l = tabelaLocal(tabela).find(x => x.id === id); if (l) Object.assign(l, campos); gravarLocal(); return; }
      await pedir(`/rest/v1/${tabela}?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", headers: { "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(campos) });
    },
    async apagar(tabela, id) {
      if (demo) { const d = local(); d[tabela] = tabelaLocal(tabela).filter(x => x.id !== id); gravarLocal(); return; }
      await pedir(`/rest/v1/${tabela}?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
    },
    /* Registro anônimo (visitas e cliques): nunca trava a navegação */
    registrar(tabela, linha) {
      try {
        if (demo) { tabelaLocal(tabela).push({ id: novoId(), criado_em: new Date().toISOString(), ...linha }); if (tabelaLocal(tabela).length > 3000) tabelaLocal(tabela).splice(0, 500); gravarLocal(); return; }
        fetch(`${CFG.supabaseUrl}/rest/v1/${tabela}`, { method: "POST", keepalive: true, headers: cab({ "Content-Type": "application/json", Prefer: "return=minimal" }, true), body: JSON.stringify(linha) }).catch(() => {});
      } catch {}
    },
    async funcao(nome, corpo) {
      if (demo) return funcoesLocais[nome](corpo);
      const r = await fetch(`${CFG.supabaseUrl}/functions/v1/${nome}`, { method: "POST", headers: cab({ "Content-Type": "application/json" }, true), body: JSON.stringify(corpo) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.mensagem || j.erro || "Não foi possível concluir agora. Tente de novo.");
      return j;
    },
    /* Função do servidor que exige login de quem administra (ex.: buscar foto e preço de um produto) */
    async funcaoAdmin(nome, corpo, opc = {}) {
      if (demo) throw new Error("No modo demonstração essa busca fica desligada.");
      return pedir(`/functions/v1/${nome}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo), signal: opc.signal });
    },
    /* Confere no banco se o usuário logado está liberado na tabela admins */
    async ehAdmin() {
      if (demo) return true;
      if (!sessao) return false;
      return Boolean(await pedir("/rest/v1/rpc/eh_admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }));
    },
    /* Login do painel */
    sessao: () => demo ? { email: "demonstração" } : sessao,
    async entrar(email, senha) {
      if (demo) return { email };
      const r = await fetch(`${CFG.supabaseUrl}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: CFG.supabaseKey, "Content-Type": "application/json" }, body: JSON.stringify({ email, password: senha }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(r.status === 400 ? "E-mail ou senha incorretos." : (j.msg || j.error_description || "Não foi possível entrar."));
      guardarSessao({ access_token: j.access_token, refresh_token: j.refresh_token, email: j.user && j.user.email }); return sessao;
    },
    sair() { guardarSessao(null); },
    /* Envia uma foto (já reduzida) e devolve o endereço público */
    async enviarFoto(arquivo, pasta = "geral") {
      const manterPng = pasta === "logos" && arquivo && arquivo.type === "image/png";
      const blob = await reduzirFoto(arquivo, manterPng ? 512 : 1400, manterPng);
      if (demo) return new Promise((ok, erro) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = erro; fr.readAsDataURL(blob); });
      const ext = manterPng ? "png" : "jpg", tipo = manterPng ? "image/png" : "image/jpeg";
      const nome = `${pasta}/${Date.now()}-${String(Math.random()).slice(2, 8)}.${ext}`;
      await pedir(`/storage/v1/object/fotos/${nome}`, { method: "POST", headers: { "Content-Type": tipo, "x-upsert": "true" }, body: blob });
      return `${CFG.supabaseUrl}/storage/v1/object/public/fotos/${nome}`;
    },
    apagarDemo() { mem = null; try { localStorage.removeItem(CHAVE_LOCAL); } catch {} }
  };

  /* Reduz a foto no navegador (lado maior até 1400 px, JPEG; logos PNG preservam transparência) */
  function reduzirFoto(arquivo, max = 1400, png = false) {
    return new Promise((ok, erro) => {
      const url = URL.createObjectURL(arquivo), im = new Image();
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height));
        const c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        const x = c.getContext("2d");
        if (!png) { x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); }
        x.drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(b => b ? ok(b) : erro(new Error("Não foi possível ler a foto.")), png ? "image/png" : "image/jpeg", png ? undefined : 0.84);
      };
      im.onerror = () => { URL.revokeObjectURL(url); erro(new Error("Esse arquivo não é uma imagem válida (fotos HEIC do iPhone precisam estar em JPG ou PNG).")); };
      im.src = url;
    });
  }

  window.Vitrine = { CFG, demo, banco, novoId, cepInfo };
})();
