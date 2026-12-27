/* Vitrine: site público. Tudo é uma página só; cada tela é um endereço com # (ex.: #cupons, #busca, #id-da-vitrine). */
(() => {
  "use strict";
  const { CFG, demo, banco, cepInfo } = window.Vitrine;
  const app = document.getElementById("app");

  /* ---------- utilidades ---------- */
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  /* Só aceita endereços seguros em links e imagens (inclui caminhos relativos em assets/) */
  const url = u => { u = String(u ?? "").trim(); return (/^(https?:\/\/|data:image\/|\/|#)/i.test(u) || (/^assets\/[^\s]+$/i.test(u) && !u.includes(".."))) ? esc(u) : "#"; };
  const brl = v => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const semAcento = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const slug = s => semAcento(s).replace(/&/g, "e").replace(/[^a-z0-9]+/g, "");
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const pecasTxt = n => plural(n, "peça", "peças");
  const hashAtual = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return location.hash.slice(1); } };

  const ICO = {
    sacola: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg>',
    seta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    voltar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    ig: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',
    yt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="2.5" y="5.5" width="19" height="13" rx="3.8"/><path d="M10 9.4l5.2 2.6-5.2 2.6z" fill="currentColor" stroke="none"/></svg>',
    tt: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48Z"/></svg>',
    wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.9L2 22l5.25-1.37A9.9 9.9 0 1 0 12.04 2Zm0 1.81a8.08 8.08 0 1 1-4.12 15.05l-.3-.18-3.11.81.83-3.02-.2-.31A8.08 8.08 0 0 1 12.04 3.8ZM8.85 8.1c-.16 0-.42.06-.64.3-.22.24-.85.83-.85 2.02s.87 2.34.99 2.5c.12.16 1.7 2.72 4.18 3.7 2.06.82 2.48.66 2.93.62.45-.04 1.45-.6 1.66-1.17.2-.58.2-1.07.14-1.17-.06-.1-.22-.16-.46-.28-.24-.12-1.45-.72-1.67-.8-.22-.08-.39-.12-.55.12-.16.24-.63.8-.77.96-.14.16-.28.18-.52.06-.24-.12-1.03-.38-1.96-1.21-.72-.65-1.21-1.45-1.35-1.69-.14-.24-.02-.37.1-.49.11-.11.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.54-1.33-.75-1.82-.2-.47-.4-.41-.55-.42h-.47Z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 13 4 4L19 7"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>',
    inicio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/></svg>',
    busca: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>',
    cupom: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z"/><path d="M14 6v12" stroke-dasharray="1.5 2"/></svg>',
    conversa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19l1.4-4.1A7.5 7.5 0 1 1 8.6 18z"/><path d="M9 10.5h6M9 13.5h4"/></svg>',
    fora: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 5h5v5M19 5l-8 8"/><path d="M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4"/></svg>',
    peca: '<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M36 12h28l26 16-10 18-10-6v54H30V40l-10 6-10-18z"/></svg>'
  };

  /* ---------- conteúdo (vem do banco, editado no painel) ---------- */
  let PERFIL = { nome: "Fran Calheira", iniciais: "FC", foto: "", arroba: "", bio: "", instagram: "", tiktok: "", youtube: "", reels: [] };
  let CONFIG = {}, SECOES = [], GRUPOS = [], VITRINES = [], CUPONS = [];
  const primeiroNome = () => String(PERFIL.nome || "").trim().split(/\s+/)[0] || "";
  /* "da Fran" quando há nome; sem nome, a frase fica neutra */
  const daDona = () => primeiroNome() ? ` da ${esc(primeiroNome())}` : "";

  async function carregarSite() {
    const pub = { publico: true };
    const [pf, cfg, secs, grs, vits, cups] = await Promise.all([
      banco.listar("perfil", pub), banco.listar("config", pub),
      banco.listar("secoes", { ...pub, ordem: "ordem.asc" }), banco.listar("grupos", { ...pub, ordem: "ordem.asc" }).catch(() => []),
      banco.listar("vitrines", { ...pub, ordem: "ordem.asc,criado_em.desc" }),
      banco.listar("cupons_lojas", { ...pub, ordem: "ordem.asc", filtro: { ativo: true } }).catch(() => [])
    ]);
    const p = pf[0] || {};
    PERFIL = { nome: p.nome || PERFIL.nome, iniciais: p.iniciais || (p.nome || PERFIL.nome).split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase(),
      foto: p.foto_url || "", arroba: p.arroba || "", bio: p.bio || "", instagram: p.instagram || "", tiktok: p.tiktok || "", youtube: p.youtube || "", reels: Array.isArray(p.reels) ? p.reels.filter(Boolean) : [] };
    CONFIG = cfg[0] || {};
    SECOES = secs.filter(s => s.visivel !== false);
    GRUPOS = grs;
    const ids = new Set(SECOES.map(s => s.id));
    VITRINES = vits.filter(v => v.visivel !== false && ids.has(v.secao)).map(v => ({ ...v, loja: v.loja || "", cupons: Array.isArray(v.cupons) ? v.cupons : [], produtos: Array.isArray(v.produtos) ? v.produtos : [] }));
    CUPONS = cups;
    document.title = `${PERFIL.nome} · Vitrine`;
  }

  /* ---------- contagem de cliques e visitas (aparecem no painel) ---------- */
  function registrarClique(vitrineId, alvo, nome, loja) {
    banco.registrar("cliques", { vitrine_id: String(vitrineId || "").slice(0, 60) || null, alvo, nome: String(nome || "").slice(0, 200) || null, loja: String(loja || "").slice(0, 60) || null });
  }
  const ORIGEM = (() => {
    try {
      const salvo = sessionStorage.getItem("origem"); if (salvo !== null) return salvo;
      const q = new URLSearchParams(location.search).get("utm_source") || "";
      let h = ""; try { h = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : ""; } catch {}
      if (h === location.hostname.replace(/^www\./, "")) h = "";
      if (!q && !h && /[?&]fbclid=/.test(location.search)) h = "instagram";
      const nomes = [[/instagram/i, "Instagram"], [/whatsapp|wa\.me/i, "WhatsApp"], [/facebook|fb\./i, "Facebook"], [/tiktok/i, "TikTok"], [/google/i, "Google"], [/t\.co$|twitter|x\.com/i, "X / Twitter"]];
      const bruto = q || h, achado = nomes.find(([r]) => r.test(bruto));
      const o = achado ? achado[1] : bruto.slice(0, 60);
      sessionStorage.setItem("origem", o); return o;
    } catch { return ""; }
  })();
  const VISITANTE = (() => { try { let v = localStorage.getItem("visitante"); if (!v) { v = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2)).slice(0, 36); localStorage.setItem("visitante", v); } return v; } catch { return "anon-" + String(Math.random()).slice(2, 12); } })();
  let ultimaVisita = null;
  function registrarVisita(id) {
    if (id === ultimaVisita) return; ultimaVisita = id;
    const sec = SECOES.find(x => x.id === id), g = GRUPOS.find(x => x.id === id), v = VITRINES.find(x => x.id === id);
    const secV = v && SECOES.find(x => x.id === v.secao);
    const pagina = !id ? "Início" : sec ? sec.titulo : g ? g.titulo : v ? v.titulo + (secV ? ` (${secV.titulo})` : "") : id.startsWith("comprar-") ? "Loja: comprar" : id.startsWith("busca") ? "Busca" : id === "cupons" ? "Cupons" : id;
    banco.registrar("visitas", { visitante: VISITANTE, pagina: String(pagina).slice(0, 80), origem: String(ORIGEM || "").slice(0, 80), aparelho: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "Celular" : "Computador" });
  }

  /* ---------- Instagram: link do reels e data do post ---------- */
  const igShare = u => { const m = String(u || "").match(/instagram\.com\/share\/(reel|p|tv)\/([A-Za-z0-9_-]+)/i); return m ? `https://www.instagram.com/share/${m[1].toLowerCase()}/${m[2]}/` : ""; };
  const igCodigo = u => { if (igShare(u)) return null; const m = String(u || "").match(/instagram\.com\/(?:[^/]+\/)?(?:reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i); return m ? m[1] : null; };
  /* Endereço limpo do Reels ou do post (preserva /share/ sem quebrar o link) */
  const igLink = u => {
    const sh = igShare(u); if (sh) return sh;
    const m = String(u || "").match(/instagram\.com\/(?:[^/]+\/)?(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
    return m ? `https://www.instagram.com/${m[1].toLowerCase() === "p" ? "p" : "reel"}/${m[2]}/` : "";
  };
  const igArroba = u => { const m = String(u || "").match(/instagram\.com\/([A-Za-z0-9_.]+)/); return m ? "@" + m[1] : "Instagram"; };
  /* O código de um post do Instagram guarda a data em que ele foi publicado */
  function dataDoCodigo(c) {
    try { const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"; let n = 0n;
      for (const ch of String(c).slice(0, 11)) { const i = A.indexOf(ch); if (i < 0) return 0; n = n * 64n + BigInt(i); }
      const t = Number(n >> 23n) + 1314220021721; return t > 1262304000000 && t < Date.now() + 864e5 ? t : 0; } catch { return 0; }
  }
  function dataPost(v) {
    if (v.publicado_em) { const t = Date.parse(String(v.publicado_em).length <= 10 ? v.publicado_em + "T12:00:00" : v.publicado_em); if (t) return t; }
    const c = igCodigo(v.reels || v.post); if (c) { const t = dataDoCodigo(c); if (t) return t; }
    if (v.criado_em) { const t = Date.parse(v.criado_em); if (t) return t; }
    return 0;
  }
  const diaMes = t => new Date(t).toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "");
  const reelHTML = u => {
    const c = igCodigo(u); if (!c) return "";
    const tipo = /\/p\//i.test(String(u)) ? "p" : "reel";
    return `<figure class="reel"><iframe src="https://www.instagram.com/${tipo}/${c}/embed" loading="lazy" scrolling="no" title="Reels${daDona()}"></iframe>
      <a class="textlink" href="https://www.instagram.com/${tipo}/${c}/" target="_blank" rel="noopener">${ICO.ig}Abrir no Instagram</a></figure>`;
  };

  /* ---------- seleções de conteúdo ---------- */
  const linkExterno = sec => (sec && /^https?:\/\//i.test(String(sec.link || "").trim())) ? String(sec.link).trim() : "";
  /* A seção da loja vende pelo próprio site, a não ser que aponte para um link externo (loja em outro endereço) */
  const ehLoja = sec => sec && sec.id === CFG.secaoLoja && !linkExterno(sec);
  const vitrinesDa = secId => VITRINES.filter(v => v.secao === secId);
  /* Capa de uma vitrine sozinha: a escolhida no painel ou a foto da primeira peça (de preferência, que não seja calçado) */
  const capaDe = v => v.capa || (v.produtos.find(p => p.foto && p.cat !== "Calçados") || v.produtos.find(p => p.foto) || {}).foto || "";
  function capasDa(lista) {
    const usadas = new Set(), m = {};
    [...lista].reverse().forEach(v => { if (v.capa) { m[v.id] = v.capa; usadas.add(v.capa); } });
    [...lista].reverse().forEach(v => { if (v.capa) return;
      const pref = v.produtos.filter(p => p.foto && p.cat !== "Calçados").map(p => p.foto);
      const todas = v.produtos.filter(p => p.foto).map(p => p.foto);
      const fotos = pref.length ? pref : todas;
      const f = fotos.find(u => !usadas.has(u)) || fotos[0] || ""; if (f) usadas.add(f); m[v.id] = f; });
    return m;
  }
  /* Todos os produtos, sem repetir, alternando entre as vitrines mais novas */
  function todosProdutos() {
    const vistos = new Set(), filas = [];
    [...VITRINES].sort((a, b) => String(b.criado_em || "").localeCompare(String(a.criado_em || ""))).forEach(v => {
      const f = []; v.produtos.forEach(p => { if (!p.link || vistos.has(p.link)) return; vistos.add(p.link); f.push({ ...p, loja: p.loja || (v.loja !== "Várias lojas" ? v.loja : ""), _v: v }); });
      if (f.length) filas.push(f);
    });
    const out = [], total = filas.reduce((a, f) => a + f.length, 0);
    for (let r = 0; out.length < total; r++) filas.forEach(f => { if (f[r]) out.push(f[r]); });
    return out;
  }
  /* Posts para a página inicial: vitrines das seções que entram nos "últimos posts" */
  function posts() {
    const fora = new Set(SECOES.filter(s => s.fora_dos_posts || ehLoja(s)).map(s => s.id)), vistos = new Set();
    return VITRINES.filter(v => !fora.has(v.secao)).map(v => ({ v, t: dataPost(v) }))
      .filter(x => { const k = x.v.reels || x.v.post || x.v.id; if (vistos.has(k)) return false; vistos.add(k); return true; })
      .sort((a, b) => (b.t - a.t) || String(b.v.criado_em || "").localeCompare(String(a.v.criado_em || "")));
  }
  const secaoDestaque = () => SECOES.find(s => s.destaque && !ehLoja(s));

  /* ---------- loja (Desapega): dados ---------- */
  let cacheLoja = null;
  async function carregarLoja(forcar) {
    if (cacheLoja && !forcar) return cacheLoja;
    const pecas = await banco.listar("desapega_pecas", { publico: true, ordem: "ordem.asc,criado_em.desc" });
    return (cacheLoja = { pecas, cfg: CONFIG });
  }
  const situacao = p => p.status === "vendido" ? "vendido" : (p.status === "reservado" && p.reservado_ate && new Date(p.reservado_ate) > new Date()) ? "reservado" : "disponivel";
  const mascaraCep = el => { const d = el.value.replace(/\D/g, "").slice(0, 8); el.value = d.length > 5 ? d.slice(0, 5) + "-" + d.slice(5) : d; return d; };
  const cotarFrete = async cep8 => { const j = await banco.funcao("frete", { cep: cep8 }); if (j.valor == null) throw new Error(j.erro || "Não foi possível calcular o frete agora."); return j; };

  /* ---------- copiar (funciona também no navegador do Instagram e do WhatsApp) ---------- */
  function copiarTexto(texto, aoCopiar, aoFalhar) {
    let deu = false;
    try {
      const t = document.createElement("textarea");
      t.value = texto; t.setAttribute("readonly", ""); t.contentEditable = "true";
      t.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px";
      document.body.append(t);
      const r = document.createRange(); r.selectNodeContents(t);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      t.select(); t.setSelectionRange(0, 9999);
      deu = document.execCommand("copy");
      t.remove(); sel.removeAllRanges();
    } catch {}
    if (deu) return aoCopiar();
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(aoCopiar).catch(aoFalhar); else aoFalhar();
  }
  function copiarCodigo(texto, btn) {
    const ok = () => { if (btn.dataset.o) return; btn.dataset.o = btn.textContent; btn.textContent = "Copiado ✓"; btn.classList.add("ok"); setTimeout(() => { btn.textContent = btn.dataset.o; btn.classList.remove("ok"); delete btn.dataset.o; }, 1800); };
    /* Se o navegador não deixar copiar, mostra o código no próprio botão */
    const mostrar = () => { btn.textContent = texto; setTimeout(() => { btn.textContent = "Copiar"; }, 4000); };
    copiarTexto(texto, ok, mostrar);
  }

  /* ---------- pedaços de tela ---------- */
  function topo() {
    if (location.hash.length > 1) return `<a class="mini" href="#">${PERFIL.foto ? `<img src="${url(PERFIL.foto)}" alt="">` : `<span>${esc(PERFIL.iniciais)}</span>`}<b>${esc(PERFIL.nome)}</b><i>${esc(PERFIL.arroba)}</i></a>`;
    const redes = [
      PERFIL.instagram && { k: "ig", nome: "Instagram", href: PERFIL.instagram, ico: ICO.ig },
      PERFIL.tiktok && { k: "tt", nome: "TikTok", href: PERFIL.tiktok, ico: ICO.tt },
      PERFIL.youtube && { k: "yt", nome: "YouTube", href: PERFIL.youtube, ico: ICO.yt }
    ].filter(Boolean);
    return `
    <section class="profile-card">
      <div class="profile-top">
        <div class="avatar">${PERFIL.foto ? `<img src="${url(PERFIL.foto)}" alt="${esc(PERFIL.nome)}" fetchpriority="high">` : esc(PERFIL.iniciais)}</div>
        <div class="profile-id">
          <h1>${esc(PERFIL.nome)}</h1>
          ${PERFIL.arroba ? `<span class="handle">${esc(PERFIL.arroba)}</span>` : ""}
        </div>
        <button class="round" id="copyLink" type="button" aria-label="Copiar link do site" title="Copiar link">${ICO.link}</button>
      </div>
      ${PERFIL.bio ? `<p class="bio">${esc(PERFIL.bio)}</p>` : ""}
      ${redes.length ? `<nav class="socials" aria-label="Redes sociais">${redes.map(r => `<a class="soc soc-${r.k}" href="${url(r.href)}" target="_blank" rel="noopener noreferrer" data-ext="${esc(r.nome)}">${r.ico}<span>${esc(r.nome)}</span></a>`).join("")}</nav>` : ""}
    </section>`;
  }
  const rodape = (t = "Todos os links são de afiliados.") => `<footer>${t} · <a href="https://cuponsdafran.com.br/cupons" target="_blank" rel="noopener noreferrer" data-ext="Cupons da Fran" style="text-decoration:underline;text-underline-offset:3px">Guia completo de cupons ↗</a></footer>`;
  const voltar = (href, texto) => `<a class="back" href="${href}">${ICO.voltar}${esc(texto)}</a>`;
  const iniciaisLoja = n => String(n || "").replace(/\(.*?\)/g, "").trim().split(/\s+/).map(w => w[0] || "").join("").slice(0, 2).toUpperCase();
  function logoLoja(c) {
    if (c.logo_url) return `<img class="logo" src="${url(c.logo_url)}" alt="" onerror="this.remove()">`;
    const d = String(c.dominio || "").trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    if (/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(d)) return `<img class="logo" src="https://www.google.com/s2/favicons?domain=${esc(d)}&sz=128" alt="" onerror="this.remove()">`;
    return `<span class="logo ini">${esc(iniciaisLoja(c.loja))}</span>`;
  }
  const labelProduto = (p, v) => p.botao ? p.botao.replace(/^Ver (na|no|em) /i, "") : (p.loja || (v && v.loja && v.loja !== "Várias lojas" ? v.loja : "")) || "Ver produto";
  /* Regras por tipo de peça para cupons específicos (ex.: VESTIDOS10 aplica só em vestidos) */
  const REGRAS_PECA = [
    [/\bvestidos?\b/, n => /\bvestidos?\b/.test(n)],
    [/\bcalcas?\b/, n => /\bcalcas?\b/.test(n)],
    [/\bsaias?\b/, n => /\bsaias?\b/.test(n)],
    [/\bjeans\b/, n => /\bjeans\b/.test(n)],
    [/\b(?:calcados?|sapatos?|sandalias?|tenis|botas?)\b/, (n, cat) => cat === "Calçados" || /sandali|tenis|sapat|bota|scarpin|rasteir|tamanco|mule/.test(n)],
    [/\b(?:bolsas?|acessorios?)\b/, (n, cat) => cat === "Acessórios" || /bolsa|cinto|brinco|colar|oculos/.test(n)],
    [/\b(?:blusas?|camisas?|regatas?)\b/, n => /\b(?:blusas?|camisas?|regatas?)\b/.test(n)],
    [/\b(?:beleza|perfumes?)\b/, (n, cat) => cat === "Beleza"]
  ];
  /* Valor mínimo do cupom (campo explícito primeiro; senão tenta ler da regra) */
  function minimoCupom(c) {
    if (!c) return 0;
    const v = c.minimo != null && c.minimo !== "" ? Number(c.minimo) : NaN;
    if (Number.isFinite(v) && v > 0) return v;
    const mm = String(c.regra || "").match(/(?:acima de|a partir de|m[ií]nimo(?:\s+de)?)\s*R?\$?\s*(\d+(?:[.,]\d+)?)/i);
    if (!mm) return 0;
    const n = Number(mm[1].includes(",") ? mm[1].replace(/\./g, "").replace(",", ".") : mm[1].replace(/\.(?=\d{3}(?:\D|$))/g, ""));
    return Number.isFinite(n) && n > 0 ? n : 0;
  }
  function regraCupomCompleta(c) {
    const partes = [];
    const base = String(c && c.regra || "").trim();
    if (base) partes.push(base);
    const min = c && c.minimo != null && c.minimo !== "" ? Number(c.minimo) : NaN;
    if (Number.isFinite(min) && min > 0 && !/(?:acima de|a partir de|m[ií]nimo)/i.test(base)) {
      partes.push(`acima de ${brl(min).replace(/,00$/, "")}`);
    }
    if (c && c.remarcados && !/remarcad/i.test(base)) {
      partes.push("acumula em remarcados");
    }
    return partes.join(" · ");
  }
  /* Calcula o preço já com os cupons aplicáveis (da vitrine ou, na falta deles, da loja em Cupons) */
  function descontoDe(p, v) {
    const preco = Number(p.preco);
    if (!(preco > 0)) return null;
    const lojaP = p.loja || (v && v.loja && v.loja !== "Várias lojas" ? v.loja : "");
    const nomeNorm = semAcento(p.nome || "");
    const filtrar = lista => (Array.isArray(lista) ? lista : []).filter(c => {
      if (!c || !c.regra) return false;
      const rg = semAcento(c.regra);
      if (/primeira compra|cashback|fisica/.test(rg) || /fisica/.test(semAcento(c.loja || ""))) return false;
      if (c.loja && lojaP && slug(c.loja) !== slug(lojaP)) return false;
      if (p.remarcado && !c.remarcados) return false;
      const m = String(c.regra).match(/(\d+(?:[.,]\d+)?)\s*%/);
      if (!m) return false;
      const pct = Number(m[1].replace(",", "."));
      if (!(pct > 0 && pct <= 80)) return false;
      const min = minimoCupom(c);
      if (min > 0 && preco < min) return false;
      const textoCupom = semAcento(`${c.codigo || ""} ${c.regra || ""}`).replace(/\d+/g, " ");
      const regraPeca = REGRAS_PECA.find(([re]) => re.test(textoCupom));
      if (regraPeca && !regraPeca[1](nomeNorm, p.cat)) return false;
      return true;
    });
    const cuponsVitrine = v && Array.isArray(v.cupons) ? v.cupons.filter(c => c && (c.codigo || c.regra)) : [];
    let lista = cuponsVitrine.length ? filtrar(cuponsVitrine)
      : (lojaP ? filtrar(CUPONS.filter(c => c.loja && slug(c.loja) === slug(lojaP))) : []);
    if (!lista.length) return null;
    let fator = 1;
    lista.forEach(c => {
      const m = String(c.regra).match(/(\d+(?:[.,]\d+)?)\s*%/);
      fator *= (1 - Number(m[1].replace(",", ".")) / 100);
    });
    if (fator < 0.2 || fator >= 1) return null;
    const final = Math.round(preco * fator * 100) / 100;
    const pct = Math.round((1 - fator) * 100);
    const temCodigo = lista.some(c => c.codigo);
    return { original: preco, final, pct, label: temCodigo ? (lista.length > 1 ? `-${pct}% c/ cupons` : `-${pct}% c/ cupom`) : `-${pct}% no link` };
  }
  /* Card de produto. A área toda abre o link da loja; "de" (opcional) leva à vitrine de origem */
  function cardProduto(p, i, { v = null, selo = false, de = false } = {}) {
    const vit = v || p._v;
    const desc = descontoDe(p, vit);
    return `<article class="card">
      <a class="card-a" href="${url(p.link)}" target="_blank" rel="noopener" data-pi="${i}">
        <div class="pic">${selo && p.loja ? `<span class="pbadge">${esc(p.loja)}</span>` : ""}${p.foto ? `<img src="${url(p.foto)}" alt="${esc(p.nome)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ICO.peca}</div>
        <div class="info">
          <span class="lj">${esc(labelProduto(p, vit))}</span>
          <p class="name">${esc(p.nome)}</p>
          ${p.tam ? `<span class="size">Tamanho ${esc(p.tam)}</span>` : ""}
          ${p.nota ? `<span class="size">${esc(p.nota)}</span>` : ""}
          ${desc ? `<div class="price-box"><span class="price off">${brl(desc.final)}</span><span class="price-old">${brl(desc.original)}</span><span class="price-tag">${esc(desc.label)}</span></div>`
            : (Number(p.preco) ? `<span class="price">${brl(p.preco)}</span>` : "")}
        </div>
      </a>
      ${de && p._v ? `<a class="from" href="#${esc(p._v.id)}">${esc(p._v.titulo)}</a>` : ""}
    </article>`;
  }
  function cardVitrine(v, capa, etiqueta) {
    const t = dataPost(v), mm = !t && String(v.titulo).match(/(\d{1,2})\/(\d{1,2})/);
    const data = t ? diaMes(t) : mm ? diaMes(new Date(2024, +mm[2] - 1, +mm[1])) : (etiqueta || "");
    return `<a class="vcard" href="#${esc(v.id)}">
      <span class="vcover">${capa ? `<img src="${url(capa)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}</span>
      <span class="vtitle">${esc(v.titulo)}</span>
      <span class="vinfo">${data ? `<span class="vdata">${esc(data)}</span> ·` : ""} ${pecasTxt(v.produtos.length)}</span>
    </a>`;
  }

  /* ---------- página inicial ---------- */
  /* Texto do cupom: separa a porcentagem ("30% OFF") da condição, para ficar fácil de ler */
  function textoCupom(c) {
    const tx = String(c.regra || ""), m = tx.match(/(at[eé]\s+)?(\d+\s*%)\s*off/i);
    const min = c && c.minimo != null && c.minimo !== "" ? Number(c.minimo) : NaN;
    const extraMin = Number.isFinite(min) && min > 0 && !/(?:acima de|a partir de|m[ií]nimo)/i.test(tx)
      ? `Em compras acima de ${brl(min).replace(/,00$/, "")}` : "";
    const extraRem = c && c.remarcados && !/remarcad/i.test(tx) ? "Acumula em remarcados" : "";
    if (!m) {
      const completo = regraCupomCompleta(c);
      return { pct: "", cond: esc(completo || "Cupom de desconto"), soLink: false };
    }
    /* O que sobra depois da porcentagem vira a condição: "+ frete grátis…" perde o "+", "(…)" perde os parênteses */
    let cond = tx.replace(m[0], "").replace(/^[\s,+]+/, "").replace(/^\((.*)\)$/, "$1").trim();
    const soLink = /link/i.test(cond);
    cond = cond.replace(/,?\s*somente atrav[eé]s dos links/i, "").replace(/\(on-?line\)/i, "no site").trim()
      .replace(/^acima de (R\$\s*)?(\d+)/i, "Em compras acima de R$ $2").replace(/^sem m[ií]nimo/i, "Sem valor mínimo");
    cond = cond ? cond.charAt(0).toUpperCase() + cond.slice(1) : "";
    const extras = [cond, extraMin, extraRem].filter(Boolean).join(" · ");
    const pct = `${m[1] ? "Até " : ""}${m[2].replace(/\s/g, "")} OFF`;
    const condHtml = `${esc(extras)}${soLink ? `${extras ? " · " : ""}Válido só pelos links${daDona()}` : ""}`;
    return { pct, cond: condHtml, soLink };
  }
  function bilhete(c) {
    const { pct, cond, soLink } = textoCupom(c);
    const acao = !c.link ? (/f[ií]sica/i.test(c.loja) ? "Mostrar cupom no caixa" : "")
      : /f[ií]sica/i.test(c.loja) ? "Mostrar cupom no caixa"
      : c.codigo && soLink ? "Copie o cupom e compre pelo link ↗"
      : !c.codigo ? `Abrir ${esc(c.loja)} com desconto ↗` : `Ir para ${esc(c.loja)} ↗`;
    return `<article class="tk${c.link ? " com-link" : ""}" data-loja="${esc(c.loja)}">
      ${c.link ? `<a class="tk-a" href="${url(c.link)}" target="_blank" rel="noopener noreferrer" aria-hidden="true" tabindex="-1"></a>` : ""}
      <div class="tk-top">
        <div class="tk-brand">${logoLoja(c)}<b>${esc(c.loja)}</b></div>
        ${pct ? `<span class="tk-pct">${esc(pct)}</span>` : ""}
      </div>
      ${cond ? `<p class="tk-cond">${cond}</p>` : ""}
      ${c.codigo ? `<div class="tk-codebox">
        <div class="tk-codewrap">
          <span class="tk-codelbl">Cupom</span>
          <span class="tk-code">${esc(c.codigo)}</span>
        </div>
        <button class="cbtn" type="button" data-code="${esc(c.codigo)}">Copiar</button>
      </div>` : `<div class="tk-codebox tk-nocode">
        <div class="tk-codewrap">
          <span class="tk-codelbl">Desconto automático</span>
          <span class="tk-nocode-txt">Ativado direto pelo link${daDona()}</span>
        </div>
      </div>`}
      ${acao ? (c.link ? `<a class="tk-go" href="${url(c.link)}" target="_blank" rel="noopener noreferrer">${acao}</a>` : `<span class="tk-go">${acao}</span>`) : ""}
    </article>`;
  }
  function ligarCupons(raizEl) {
    raizEl.querySelectorAll(".tk").forEach(t => {
      t.querySelectorAll(".tk-a, a.tk-go").forEach(link => {
        link.addEventListener("click", () => registrarClique("", "loja", t.dataset.loja, t.dataset.loja));
      });
      const btn = t.querySelector(".cbtn");
      const box = t.querySelector(".tk-codebox");
      if (btn) {
        const acaoCopiar = e => { e.stopPropagation(); registrarClique("", "cupom", btn.dataset.code, t.dataset.loja); copiarCodigo(btn.dataset.code, btn); };
        btn.addEventListener("click", acaoCopiar);
        if (box) box.addEventListener("click", e => { if (!e.target.closest(".cbtn")) acaoCopiar(e); });
      }
    });
  }
  /* Detecta os grupos de ofertas principais (Farm e Renner/Riachuelo/C&A) para destaque estilo Cupons da Fran */
  const ehGrupoOfertaDestaque = sec => {
    const ext = linkExterno(sec);
    if (!ext || !/whatsapp|wa\.me|wa\.link/i.test(ext)) return false;
    const t = semAcento(`${sec.id} ${sec.titulo}`);
    return /\bfarm\b|\brenner\b|\briachuelo\b|\brchlo\b|\bdress\b/.test(t);
  };
  function chipsGrupo(sec) {
    const t = semAcento(`${sec.id} ${sec.titulo}`);
    const marcas = [
      [/\bfarm\b/, "FARM"],
      [/\bdress\b/, "Dress To"],
      [/\brenner\b/, "Renner"],
      [/\briachuelo\b|\brchlo\b/, "Riachuelo"],
      [/c&a|\bcea\b/, "C&A"]
    ].filter(([re]) => re.test(t));
    if (!marcas.length) return `<span class="wg-pill">Ofertas</span>`;
    return marcas.map(([, nome]) => `<span class="wg-pill">${esc(nome)}</span>`).join("");
  }
  function blocoGruposWhatsApp(gruposWa) {
    if (!gruposWa.length) return "";
    return `<section class="wagroups" aria-label="Grupos de ofertas no WhatsApp">
      <div class="wg-head">
        <span class="wg-kicker">WhatsApp · Grátis</span>
        <h2>Grupos de ofertas</h2>
        <p>Promoções relâmpago em primeira mão. Sai quando quiser.</p>
      </div>
      <div class="wg-list">${gruposWa.map(s => `<a class="wg-card" href="${url(linkExterno(s))}" target="_blank" rel="noopener noreferrer" data-ext="${esc(s.titulo)}">
        <span class="wg-ico">${ICO.wa}</span>
        <span class="wg-info">
          <span class="wg-title">${esc(s.titulo)}</span>
          <span class="wg-pills">${chipsGrupo(s)}</span>
        </span>
        <span class="wg-go">Entrar ↗</span>
      </a>`).join("")}</div>
    </section>`;
  }
  function cartaoSecao({ href, link, fotos, titulo, desc, contagem, destaque }) {
    return `<a class="section${destaque ? " dest" : ""}" href="${link ? url(link) : "#" + esc(href)}"${link ? ` target="_blank" rel="noopener noreferrer" data-ext="${esc(titulo)}"` : ""}>
      <span class="s-pics s-pics-${Math.max(Math.min(fotos.length, 3), 1)}">${fotos.length ? fotos.slice(0, 3).map(f => `<img src="${url(f)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`).join("") : `<span class="s-ph">${!link ? ICO.sacola : /whatsapp|wa\.me|wa\.link/i.test(link) ? ICO.wa : ICO.fora}</span>`}</span>
      <span class="s-text"><span class="s-kicker"></span><span class="s-title">${esc(titulo)}</span>${desc ? `<span class="s-desc">${esc(desc)}</span>` : ""}<span class="s-count">${esc(contagem)}</span></span>
      <span class="chev">${ICO.seta}</span>
    </a>`;
  }
  const fotosDaSecao = sec => { if (sec.capa) return [sec.capa]; const l = vitrinesDa(sec.id), c = capasDa(l); return l.map(v => c[v.id]).filter(Boolean).slice(0, 3); };
  function listaSecoes(ocultarIds = new Set()) {
    const dest = secaoDestaque(), cartoes = [];
    if (dest && !ocultarIds.has(dest.id)) { const n = vitrinesDa(dest.id).length; cartoes.push(cartaoSecao({ href: dest.id, fotos: fotosDaSecao(dest), titulo: dest.titulo, desc: dest.descricao, contagem: n ? plural(n, "vitrine", "vitrines") : "Em breve", destaque: n > 0 })); }
    GRUPOS.forEach(g => {
      const membros = SECOES.filter(s => s.grupo === g.id && s !== dest && !ehLoja(s) && !ocultarIds.has(s.id)); if (!membros.length) return;
      const comVit = membros.filter(s => vitrinesDa(s.id).length), n = membros.reduce((a, s) => a + vitrinesDa(s.id).length, 0);
      const capas = membros.map(s => s.capa).filter(Boolean);
      cartoes.push(cartaoSecao({ href: g.id, fotos: capas.length ? capas : membros.flatMap(fotosDaSecao).slice(0, 3), titulo: g.titulo,
        desc: comVit.length ? [...new Set(comVit.map(s => s.marca || s.titulo))].join(", ") + ". Tudo num lugar só" : g.descricao,
        contagem: n ? plural(n, g.singular || "vitrine", g.plural || "vitrines") : "Em breve" }));
    });
    const idsGrupo = new Set(GRUPOS.map(g => g.id));
    SECOES.filter(s => s !== dest && !ocultarIds.has(s.id) && !(s.grupo && idsGrupo.has(s.grupo) && !ehLoja(s))).forEach(s => {
      const n = vitrinesDa(s.id).length;
      const ext = linkExterno(s);
      cartoes.push(cartaoSecao({ href: s.id, link: ext, fotos: ehLoja(s) ? (s.capa ? [s.capa] : []) : fotosDaSecao(s), titulo: s.titulo, desc: s.descricao, contagem: ext ? "Abrir ↗" : ehLoja(s) ? "Em breve" : n ? plural(n, "vitrine", "vitrines") : "Em breve" }));
    });
    return cartoes.join("");
  }
  function home() {
    const ps = posts(), dest = secaoDestaque();
    const gruposWa = SECOES.filter(ehGrupoOfertaDestaque);
    const secDesapega = SECOES.find(s => s.id === CFG.secaoLoja);
    const secAchados = SECOES.find(s => !ehGrupoOfertaDestaque(s) && /achad/i.test(semAcento(`${s.id} ${s.titulo}`)));
    const atalhos = [];
    if (dest) atalhos.push({ href: "#" + dest.id, ico: ICO.sacola, titulo: "Looks", sub: ps.length ? `${ps.length} Reels` : "Ver looks", destaque: true });
    if (CUPONS.length) atalhos.push({ href: "#cupons", ico: ICO.cupom, titulo: "Cupons", sub: plural(CUPONS.length, "loja", "lojas") });
    if (secDesapega) {
      const ext = linkExterno(secDesapega);
      atalhos.push({ href: ext || "#" + secDesapega.id, ext: Boolean(ext), ico: ICO.fora, titulo: secDesapega.titulo, sub: ext ? "Peças da Fran ↗" : "Peças à venda" });
    }
    if (secAchados) {
      const ext = linkExterno(secAchados);
      atalhos.push({ href: ext || "#" + secAchados.id, ext: Boolean(ext), ico: /whatsapp|wa\.me/i.test(ext) ? ICO.wa : ICO.fora, titulo: "Achadinhos", sub: "Grupo ofertas ↗" });
    } else if (atalhos.length < 4) {
      atalhos.push({ href: "#busca", ico: ICO.busca, titulo: "Buscar peças", sub: plural(todosProdutos().length, "peça", "peças") });
    }
    const ocultarSecoes = new Set([...gruposWa.map(s => s.id), ...(dest ? [dest.id] : [])]);
    const outrasSecoes = listaSecoes(ocultarSecoes);

    app.innerHTML = topo() + `
    ${PERFIL.reels.length ? `<div class="divider">Reels</div><div class="reels">${PERFIL.reels.map(reelHTML).join("")}</div>` : ""}
    <a class="sbox" href="#busca">${ICO.busca}<span>Qual peça você viu no Instagram?</span></a>
    ${atalhos.length ? `<nav class="quicknav" aria-label="Atalhos">${atalhos.map(a => `<a class="qcard${a.destaque ? " dest" : ""}" href="${a.ext ? url(a.href) : esc(a.href)}"${a.ext ? ` target="_blank" rel="noopener noreferrer" data-ext="${esc(a.titulo)}"` : ""}>
      <span class="q-ico">${a.ico}</span>
      <span class="q-txt"><b>${esc(a.titulo)}</b><small>${esc(a.sub)}</small></span>
    </a>`).join("")}</nav>` : ""}
    ${blocoGruposWhatsApp(gruposWa)}
    ${ps.length ? `<section class="blk">
      <div class="blk-h"><h2>Últimos looks</h2>${dest ? `<a href="#${esc(dest.id)}">Ver todos (${ps.length}) →</a>` : ""}</div>
      <div class="looks-strip">${ps.slice(0, 8).map(({ v, t }, idx) => { const cp = capaDe(v); return `<a class="look-card" href="#${esc(v.id)}">${cp ? `<img src="${url(cp)}" alt="" loading="${idx < 4 ? "eager" : "lazy"}" referrerpolicy="no-referrer">` : `<span class="s-ph">${ICO.peca}</span>`}${idx === 0 ? '<span class="look-novo">Novo</span>' : ""}<span class="look-info"><span class="look-t">${esc(v.titulo)}</span><span class="look-m">${t ? `${esc(diaMes(t))} · ` : ""}${pecasTxt(v.produtos.length)}</span></span></a>`; }).join("")}</div>
    </section>` : ""}
    ${CUPONS.length ? `<section class="blk" id="secao-cupons">
      <div class="blk-h"><h2>Cupons${daDona()}</h2><a href="#cupons">Ver todos →</a></div>
      <p class="blk-sub">Toque em <strong>Copiar</strong> e abra a loja pelo link para garantir o desconto.</p>
      <div class="cupons-grid" id="faixa-cupons">${CUPONS.map(bilhete).join("")}</div>
    </section>` : ""}
    ${outrasSecoes ? `<section class="blk">
      <div class="blk-h"><h2>${GRUPOS.length ? "Lives, provadores e mais" : "Mais" + daDona()}</h2></div>
      <nav class="sections" aria-label="Mais seções">${outrasSecoes}</nav>
    </section>` : ""}
    ${rodape()}`;
    app.querySelectorAll(".s-kicker").forEach((k, i) => k.textContent = String(i + 1).padStart(2, "0"));

    /* A seção da loja mostra quantas peças estão disponíveis e as fotos delas */
    const cartLoja = app.querySelector(`a.section[href="#${CSS.escape(CFG.secaoLoja)}"]`);
    if (cartLoja) carregarLoja().then(({ pecas }) => {
      if (!document.body.contains(cartLoja) || !pecas.length) return;
      const disp = pecas.filter(p => situacao(p) === "disponivel");
      cartLoja.querySelector(".s-count").textContent = disp.length ? pecasTxt(disp.length) : "Esgotado";
      const pics = cartLoja.querySelector(".s-pics"), fs = disp.filter(p => p.foto_url).slice(0, 3).map(p => p.foto_url);
      if (pics && fs.length && !pics.querySelector("img")) { pics.className = "s-pics s-pics-" + fs.length; pics.innerHTML = fs.map(f => `<img src="${url(f)}" alt="" loading="lazy">`).join(""); animar(); }
    }).catch(() => {});

    const b = document.getElementById("copyLink");
    if (b) b.addEventListener("click", () => copiarTexto(location.href.split(/[?#]/)[0], () => { b.classList.add("ok"); b.title = "Link copiado"; setTimeout(() => b.classList.remove("ok"), 1600); }, () => {}));
    ligarCupons(app);
  }

  /* ---------- seção e grupo ---------- */
  function cabecalhoSecao(sec) {
    return `<section class="head">
      <h2>${esc(sec.titulo)}</h2>
      ${sec.descricao ? `<span class="vmeta">${esc(sec.descricao)}</span>` : ""}
      ${sec.instagram ? `<a class="textlink" href="${url(sec.instagram)}" target="_blank" rel="noopener">${ICO.ig}${esc(igArroba(sec.instagram))} no Instagram</a>` : ""}
    </section>`;
  }
  function secao(sec) {
    const lista = vitrinesDa(sec.id), capas = capasDa(lista);
    app.innerHTML = topo() + voltar("#", "Início") + cabecalhoSecao(sec) + `
    <div class="vgrid">${lista.length ? lista.map(v => cardVitrine(v, capas[v.id])).join("") : '<p class="empty">Em breve, novidades por aqui.</p>'}</div>
    ${rodape()}`;
  }
  function grupo(g) {
    const blocos = SECOES.filter(s => s.grupo === g.id && !ehLoja(s)).map(s => ({ s, vs: vitrinesDa(s.id) })).filter(x => x.vs.length);
    app.innerHTML = topo() + voltar("#", "Início") + `
    <section class="head"><h2>${esc(g.titulo)}</h2>${g.descricao ? `<span class="vmeta">${esc(g.descricao)}</span>` : ""}</section>
    ${blocos.length > 1 ? `<nav class="g-tabs" aria-label="Lojas">${blocos.map(({ s }, i) => `<button type="button" data-i="${i}">${esc(s.marca || s.titulo)}</button>`).join("")}</nav>` : ""}
    <div class="g-lista">${blocos.length ? blocos.map(({ s, vs }, i) => { const capas = capasDa(vs); return `
      <section class="g-marca" id="g-${i}"><div class="g-h"><h3>${esc(s.marca || s.titulo)}</h3><span>${plural(vs.length, g.singular || "vitrine", g.plural || "vitrines")}</span></div>
      <div class="vgrid">${vs.map(v => cardVitrine(v, capas[v.id], g.etiqueta)).join("")}</div></section>`; }).join("") : '<p class="empty">Em breve, novidades por aqui.</p>'}</div>
    ${rodape()}`;
    app.querySelectorAll(".g-tabs button").forEach(b => b.addEventListener("click", () => { const el = document.getElementById("g-" + b.dataset.i); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }));
  }

  /* ---------- vitrine ---------- */
  let filtro = "Todos";
  function vitrine(v) {
    const sec = SECOES.find(x => x.id === v.secao), g = sec && GRUPOS.find(x => x.id === sec.grupo);
    const cats = ["Todos", ...new Set(v.produtos.map(p => p.cat).filter(Boolean))];
    const cupons = v.cupons.filter(c => c && (c.loja || c.codigo || c.regra));
    const ig = igLink(v.reels || v.post);
    let itens = v.produtos.filter(p => filtro === "Todos" || p.cat === filtro);
    app.innerHTML = topo() + (g ? voltar("#" + g.id, g.titulo) : sec ? voltar("#" + sec.id, sec.titulo) : voltar("#", "Início")) + `
    <section class="head">
      <span class="vmeta">${[v.tipo, v.loja].filter(Boolean).map(esc).join(" · ")}</span>
      <h2>${esc(v.titulo)}</h2>
      ${cupons.length ? `<div class="coupons">${cupons.map(c => { const rg = regraCupomCompleta(c); return `<div class="coupon">
        <div class="txt"><span class="k">${c.loja ? esc(c.loja) + (rg ? " · " : "") : ""}${esc(rg)}</span>${c.codigo ? `<span class="code">${esc(c.codigo)}</span>` : `<span class="code nocode">Desconto já no link</span>`}</div>
        ${c.codigo ? `<button class="cbtn" type="button" data-code="${esc(c.codigo)}" data-l="${esc(c.loja || "")}">Copiar</button>` : ""}</div>`; }).join("")}</div>` : ""}
      ${ig ? `<a class="verreel" href="${ig}" target="_blank" rel="noopener">${capaDe(v) ? `<img src="${url(capaDe(v))}" alt="" referrerpolicy="no-referrer">` : ""}<span>${v.tipo === "Carrossel" || ig.includes("/p/") ? (v.tipo === "Post" ? "Ver o post no Instagram" : "Ver o carrossel no Instagram") : "Assistir o Reels"}</span><span class="seta">↗</span></a>` : ""}
    </section>
    <div class="bar">
      <span class="count" id="v-count">${pecasTxt(itens.length)}</span>
      ${cats.length > 2 ? `<div class="chips" id="chips">${cats.map(c => `<button type="button" class="chip" aria-pressed="${c === filtro}" data-c="${esc(c)}">${esc(c)}</button>`).join("")}</div>` : ""}
    </div>
    <div id="v-lista"></div>
    ${rodape()}`;
    const vLista = document.getElementById("v-lista"), vCount = document.getElementById("v-count");
    const renderItens = semEspera => {
      itens = v.produtos.filter(p => filtro === "Todos" || p.cat === filtro);
      vCount.textContent = pecasTxt(itens.length);
      vLista.innerHTML = itens.length ? `<div class="grid">${itens.map((p, i) => cardProduto(p, i, { v })).join("")}</div>` : '<p class="empty">Em breve, peças por aqui.</p>';
      animar(semEspera);
    };
    renderItens(false);
    vLista.addEventListener("click", e => { const a = e.target.closest("[data-pi]"); if (!a) return; const p = itens[+a.dataset.pi]; if (p) registrarClique(v.id, "produto", p.nome, p.loja || v.loja); });
    const chips = document.getElementById("chips");
    if (chips) chips.addEventListener("click", e => {
      const b = e.target.closest(".chip"); if (!b) return;
      filtro = b.dataset.c;
      chips.querySelectorAll(".chip").forEach(c => c.setAttribute("aria-pressed", String(c.dataset.c === filtro)));
      renderItens(true);
    });
    app.querySelectorAll(".coupon .cbtn").forEach(b => b.addEventListener("click", () => { registrarClique(v.id, "cupom", b.dataset.code, b.dataset.l); copiarCodigo(b.dataset.code, b); }));
  }

  /* ---------- busca ---------- */
  function busca(qBruto) {
    const todos = todosProdutos();
    const lojas = [...new Set(todos.map(p => p.loja).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    const sugestoes = Array.isArray(CONFIG.sugestoes) && CONFIG.sugestoes.length ? CONFIG.sugestoes : ["Vestido", "Bolsa", "Tênis", "Sandália", "Calça", "Camisa"];
    let q = qBruto || "", loja = "", lista = [];
    if (q.includes("&loja=")) {
      const idx = q.indexOf("&loja=");
      const lParam = q.slice(idx + 6);
      q = q.slice(0, idx);
      loja = lojas.find(l => l === lParam || slug(l) === slug(lParam)) || "";
    }
    if (!loja && slug(q)) {
      const lojaQ = lojas.find(l => slug(l) === slug(q));
      if (lojaQ) { loja = lojaQ; q = ""; }
    }
    app.innerHTML = topo() + voltar("#", "Início") + `
    <section class="head" style="padding-bottom:0"><h2>Buscar</h2><span class="vmeta">${plural(todos.length, "produto", "produtos")} das vitrines${daDona()}</span></section>
    <form class="sform" role="search">
      <label class="sinput">${ICO.busca}<input id="q" type="search" placeholder="Ex.: vestido, bolsa${lojas[0] ? ", " + esc(lojas[0]) : ""}…" value="${esc(q)}" autocomplete="off" enterkeyhint="search" aria-label="Buscar"><button type="button" id="limpar" aria-label="Limpar">×</button></label>
      ${lojas.length ? `<div class="chips" id="flojas"><button type="button" class="chip" data-l="" aria-pressed="true">Todas</button>${lojas.map(l => `<button type="button" class="chip" data-l="${esc(l)}" aria-pressed="false">${esc(l)}</button>`).join("")}</div>` : ""}
    </form>
    <div id="res"></div>
    ${rodape()}`;
    const inp = document.getElementById("q"), res = document.getElementById("res");
    const atualizarHash = () => {
      const txt = inp.value.trim();
      let h = "#busca";
      if (txt && loja) h = `#busca=${encodeURIComponent(txt)}&loja=${encodeURIComponent(loja)}`;
      else if (txt) h = `#busca=${encodeURIComponent(txt)}`;
      else if (loja) h = `#busca=${encodeURIComponent(loja)}`;
      if (location.hash !== h) history.replaceState(null, "", h);
    };
    const desenhar = (sincHash = true) => {
      if (sincHash) atualizarHash();
      const termos = semAcento(inp.value).split(/\s+/).filter(Boolean);
      lista = todos.filter(p => (!loja || p.loja === loja) && termos.every(t => semAcento(`${p.nome} ${p.loja} ${p.cat} ${p._v.titulo}`).includes(t)));
      app.querySelectorAll("#flojas .chip").forEach(c => c.setAttribute("aria-pressed", String(c.dataset.l === loja)));
      const cards = `<div class="grid">${lista.map((p, i) => cardProduto(p, i, { selo: true, de: true })).join("")}</div>`;
      res.innerHTML = (!termos.length && !loja)
        ? `<p class="res-n" style="margin:4px 0 10px">Sugestões</p><div class="dica">${sugestoes.map(s => `<button type="button" data-s="${esc(s)}">${esc(s)}</button>`).join("")}</div>
           <p class="res-n" style="margin:22px 0 12px">Tudo (${lista.length})</p>${cards}`
        : `<p class="res-n" style="margin:4px 0 12px">${plural(lista.length, "resultado", "resultados")}</p>${lista.length ? cards : '<p class="empty">Nada encontrado. Tente outra palavra.</p>'}`;
      animar(true);
    };
    res.addEventListener("click", e => {
      const s = e.target.closest("[data-s]"); if (s) { inp.value = s.dataset.s; return desenhar(); }
      const a = e.target.closest("[data-pi]"); if (a) { const p = lista[+a.dataset.pi]; if (p) registrarClique(p._v.id, "produto", p.nome, p.loja); }
    });
    app.querySelector(".sform").addEventListener("submit", e => { e.preventDefault(); inp.blur(); });
    inp.addEventListener("input", () => desenhar());
    document.getElementById("limpar").onclick = () => { inp.value = ""; desenhar(); inp.focus(); };
    const fl = document.getElementById("flojas");
    if (fl) fl.addEventListener("click", e => { const c = e.target.closest(".chip"); if (!c) return; loja = c.dataset.l; desenhar(); });
    desenhar(false);
  }

  /* ---------- cupons ---------- */
  function cupons() {
    app.innerHTML = topo() + voltar("#", "Início") + `
    <section class="head"><h2>Cupons</h2><span class="vmeta">Todos os cupons e descontos${daDona()}, num lugar só</span></section>
    <div class="cupons-grid">${CUPONS.length ? CUPONS.map(bilhete).join("") : '<p class="empty">Nenhum cupom no momento.</p>'}</div>
    <p class="note">Para o desconto valer, compre pelos links daqui do site.</p>
    ${rodape()}`;
    ligarCupons(app);
  }

  /* ---------- loja (Desapega) ---------- */
  const avisoLoja = () => `<p class="note" style="text-align:center">Peças usadas, vendidas no estado descrito nas fotos e medidas. Não aceitamos trocas nem devoluções. Confira tudo antes de comprar.${PERFIL.instagram ? ` Dúvidas? Fale com a gente pelo <a href="${url(PERFIL.instagram)}" target="_blank" rel="noopener" style="text-decoration:underline">Instagram</a>.` : ""}</p>`;
  const origem = cfg => esc(cfg.origem_texto || "nossa cidade");
  function cardPeca(p) {
    const st = situacao(p);
    return `<article class="card dp ${st !== "disponivel" ? "sold" : ""}">
      <div class="pic">${p.foto_url ? `<img src="${url(p.foto_url)}" alt="${esc(p.nome)}" loading="lazy" onerror="this.remove()">` : ICO.peca}
        ${st !== "disponivel" ? `<span class="dp-status">${st === "vendido" ? "Vendido" : "Reservado"}</span>` : ""}</div>
      <div class="info">
        <p class="name">${esc(p.nome)}</p>
        ${p.tamanho ? `<span class="size">Tamanho ${esc(p.tamanho)}</span>` : ""}
        ${p.estado ? `<span class="size">${esc(p.estado)}</span>` : ""}
        <span class="price">${brl(p.preco)}</span>
        <a class="buy" href="#comprar-${esc(p.id)}" ${st !== "disponivel" ? 'aria-disabled="true" tabindex="-1"' : ""}>${st === "vendido" ? "Vendido" : st === "reservado" ? "Reservado" : "Comprar"}</a>
      </div>
    </article>`;
  }
  async function loja(sec) {
    app.innerHTML = topo() + voltar("#", "Início") + cabecalhoSecao(sec) + `<div id="dp"><p class="loading">Carregando as peças…</p></div>
    ${rodape("Pagamento seguro pelo PagBank · Pix ou cartão")}`;
    const box = document.getElementById("dp");
    try {
      const { pecas, cfg } = await carregarLoja(true);
      if (!document.body.contains(box)) return;
      if (!pecas.length) { box.innerHTML = '<p class="empty">Em breve, peças por aqui.</p>'; return; }
      const disp = pecas.filter(p => situacao(p) === "disponivel").length;
      box.innerHTML = `<form class="sim" id="sim" novalidate>
          <div class="sim-h"><span class="legend">Simular frete</span><span class="note">SEDEX saindo de ${origem(cfg)}</span></div>
          <div class="sim-row"><input id="sim-cep" name="cep" inputmode="numeric" maxlength="9" placeholder="Seu CEP" aria-label="Seu CEP" autocomplete="postal-code"><button class="cbtn" type="submit">Calcular</button></div>
          <p class="note" id="sim-res" aria-live="polite"></p>
        </form>
        <div class="bar" style="margin:16px 0"><span class="count">${plural(disp, "disponível", "disponíveis")}</span><span class="count">${cfg.retirada_ativa ? "Envio ou retirada" : "Envio para todo o Brasil"}</span></div>
        <div class="grid">${pecas.map(cardPeca).join("")}</div>
        <div style="margin-top:22px">${avisoLoja()}</div>`;
      const cep = document.getElementById("sim-cep"), res = document.getElementById("sim-res");
      const calc = async () => {
        const d = mascaraCep(cep);
        if (d.length !== 8) { res.textContent = "Digite os 8 números do CEP."; return; }
        res.textContent = "Calculando…";
        try { const fr = await cotarFrete(d); res.innerHTML = `<b>${brl(fr.valor)}</b> de SEDEX para ${esc(fr.cidade)}/${esc(fr.uf)}${fr.prazo ? " · " + esc(fr.prazo) : ""}`; }
        catch (e) { res.textContent = e.message; }
      };
      cep.addEventListener("input", () => { if (mascaraCep(cep).length === 8) calc(); });
      document.getElementById("sim").addEventListener("submit", e => { e.preventDefault(); calc(); });
      animar();
    } catch { box.innerHTML = '<p class="empty">Não foi possível carregar as peças agora. Atualize a página em instantes.</p>'; }
  }
  async function comprar(id) {
    const sec = SECOES.find(ehLoja);
    app.innerHTML = topo() + voltar("#" + CFG.secaoLoja, sec ? sec.titulo : "Loja") + `<div id="cp"><p class="loading">Carregando…</p></div>`;
    const box = document.getElementById("cp");
    let p, cfg;
    try { const d = await carregarLoja(true); cfg = d.cfg; p = d.pecas.find(x => String(x.id) === id); }
    catch { box.innerHTML = '<p class="empty">Não foi possível carregar a peça. Atualize a página.</p>'; return; }
    if (!document.body.contains(box)) return;
    if (!p) { box.innerHTML = '<p class="empty">Essa peça não está mais disponível.</p>'; return; }
    if (situacao(p) !== "disponivel") { box.innerHTML = `<p class="empty">Essa peça está ${situacao(p) === "vendido" ? "vendida" : "reservada por outra pessoa no momento"}.</p>`; return; }
    const preco = Number(p.preco);
    const fotos = (Array.isArray(p.fotos) && p.fotos.length ? p.fotos : [p.foto_url]).filter(Boolean);
    let frete = null, freteInfo = "";
    box.innerHTML = `
    <section class="pdp">
      <div class="gal">
        <div class="pic main">${fotos.length ? `<img id="g-main" src="${url(fotos[0])}" alt="${esc(p.nome)}">` : ICO.peca}</div>
        ${fotos.length > 1 ? `<div class="thumbs" role="group" aria-label="Fotos da peça">${fotos.map((u, i) => `<button type="button" class="th" data-u="${url(u)}" aria-pressed="${i === 0}" aria-label="Foto ${i + 1}"><img src="${url(u)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}
      </div>
      <div class="pdp-info">
        <h2>${esc(p.nome)}</h2>
        <span class="price">${brl(preco)}</span>
        <dl class="specs">
          ${p.tamanho ? `<dt>Tamanho</dt><dd>${esc(p.tamanho)}</dd>` : ""}
          ${p.estado ? `<dt>Estado</dt><dd>${esc(p.estado)}</dd>` : ""}
          ${p.medidas ? `<dt>Medidas</dt><dd>${esc(p.medidas)}</dd>` : ""}
        </dl>
        ${p.descricao ? `<p class="note">${esc(p.descricao)}</p>` : ""}
      </div>
    </section>
    <section class="head"><h2>Finalizar compra</h2></section>
    <form class="form" id="fcompra" novalidate>
      <div class="field"><label for="f-nome">Nome completo</label><input id="f-nome" name="nome" autocomplete="name" required></div>
      <div class="row2">
        <div class="field"><label for="f-email">E-mail</label><input id="f-email" name="email" type="email" autocomplete="email" required></div>
        <div class="field"><label for="f-tel">Celular</label><input id="f-tel" name="telefone" type="tel" autocomplete="tel" inputmode="tel"></div>
      </div>
      <span class="legend">Entrega</span>
      <div class="opts">
        <label class="opt"><input type="radio" name="entrega" value="envio" checked><span class="o-t">SEDEX<span class="o-s" id="f-prazo">Saindo de ${origem(cfg)}. Informe o CEP para calcular.</span></span><span class="o-v" id="f-frete-v">—</span></label>
        ${cfg.retirada_ativa ? `<label class="opt"><input type="radio" name="entrega" value="retirada"><span class="o-t">Retirada<span class="o-s">${esc(cfg.retirada_texto || "")}</span></span><span class="o-v">Grátis</span></label>` : ""}
      </div>
      <div id="f-end" class="form">
        <div class="row3">
          <div class="field"><label for="f-cep">CEP</label><input id="f-cep" name="cep" inputmode="numeric" autocomplete="postal-code" maxlength="9"></div>
          <div class="field"><label for="f-uf">UF</label><input id="f-uf" name="uf" maxlength="2" autocomplete="address-level1"></div>
        </div>
        <div class="field"><label for="f-endereco">Rua</label><input id="f-endereco" name="endereco" autocomplete="address-line1"></div>
        <div class="row2">
          <div class="field"><label for="f-numero">Número</label><input id="f-numero" name="numero"></div>
          <div class="field"><label for="f-compl">Complemento</label><input id="f-compl" name="complemento" autocomplete="address-line2"></div>
        </div>
        <div class="row2">
          <div class="field"><label for="f-bairro">Bairro</label><input id="f-bairro" name="bairro"></div>
          <div class="field"><label for="f-cidade">Cidade</label><input id="f-cidade" name="cidade" autocomplete="address-level2"></div>
        </div>
      </div>
      <div class="totals">
        <div><span>Peça</span><span>${brl(preco)}</span></div>
        <div><span>Entrega</span><span id="t-frete">Informe o CEP</span></div>
        <div class="tot"><span>Total</span><span id="t-total">${brl(preco)}</span></div>
      </div>
      ${avisoLoja()}
      <p class="err" id="f-err" role="alert" hidden></p>
      <button class="pay" type="submit" id="f-pay">Ir para o pagamento</button>
      <p class="note" style="text-align:center">Você paga com Pix ou cartão no ambiente seguro do PagBank. A peça fica reservada por 30 minutos.</p>
    </form>`;
    box.querySelectorAll(".th").forEach(b => b.addEventListener("click", () => {
      document.getElementById("g-main").src = b.dataset.u;
      box.querySelectorAll(".th").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    }));
    const f = document.getElementById("fcompra"), end = document.getElementById("f-end"), cep = document.getElementById("f-cep");
    const prazoPadrao = `Saindo de ${origem(cfg)}. Informe o CEP para calcular.`;
    const atualizar = () => {
      const envio = f.entrega.value === "envio";
      end.hidden = !envio;
      document.getElementById("f-frete-v").textContent = frete == null ? "—" : brl(frete);
      document.getElementById("f-prazo").textContent = freteInfo || prazoPadrao;
      document.getElementById("t-frete").textContent = !envio ? "Grátis" : frete == null ? "Informe o CEP" : brl(frete);
      document.getElementById("t-total").textContent = brl(preco + (envio && frete != null ? frete : 0));
    };
    f.addEventListener("change", e => { if (e.target.name === "entrega") atualizar(); });
    atualizar();
    let ultimoCep = "";
    cep.addEventListener("input", async () => {
      const d = mascaraCep(cep);
      if (d.length !== 8) { frete = null; freteInfo = ""; atualizar(); return; }
      const mudouCep = d !== ultimoCep;
      ultimoCep = d;
      freteInfo = "Calculando o frete…"; atualizar();
      cepInfo(d).then(j => {
        if (!j || mascaraCep(cep) !== d) return;
        f.endereco.value = j.logradouro || (mudouCep ? "" : f.endereco.value);
        f.bairro.value = j.bairro || (mudouCep ? "" : f.bairro.value);
        f.cidade.value = j.localidade || f.cidade.value; f.uf.value = j.uf || f.uf.value;
        if (document.activeElement === cep) f.numero.focus();
      });
      try { const fr = await cotarFrete(d); if (mascaraCep(cep) !== d) return; frete = Number(fr.valor); freteInfo = `Para ${fr.cidade}/${fr.uf}${fr.prazo ? " · " + fr.prazo : ""}`; }
      catch (e) { if (mascaraCep(cep) !== d) return; frete = null; freteInfo = e.message; }
      atualizar();
    });
    f.addEventListener("submit", async e => {
      e.preventDefault();
      const err = document.getElementById("f-err"), btn = document.getElementById("f-pay");
      const dados = Object.fromEntries(new FormData(f).entries());
      const erro = t => { err.textContent = t; err.hidden = false; };
      const falta = !dados.nome || !dados.email || (dados.entrega === "envio" && (!dados.cep || !dados.endereco || !dados.numero || !dados.cidade || !dados.uf));
      if (falta) return erro("Preencha nome, e-mail" + (dados.entrega === "envio" ? " e o endereço completo." : "."));
      if (!String(dados.nome).trim().includes(" ")) return erro("Informe seu nome e sobrenome.");
      if (!/^\S+@\S+\.\S+$/.test(dados.email)) return erro("Confira o e-mail informado.");
      if (dados.entrega === "envio" && frete == null) return erro("Informe um CEP válido para calcular o frete.");
      err.hidden = true; btn.disabled = true; btn.textContent = "Abrindo o pagamento…";
      try {
        const j = await banco.funcao("checkout", { ...dados, peca_id: p.id });
        if (!j.url) throw new Error("Não foi possível abrir o pagamento. Tente de novo.");
        try { sessionStorage.setItem("ultimoPedido", j.pedido); } catch {}
        cacheLoja = null;
        location.href = j.url;
      } catch (ex) { erro(ex.message); btn.disabled = false; btn.textContent = "Ir para o pagamento"; }
    });
  }
  function retorno(tipo) {
    const quem = primeiroNome() ? `a ${esc(primeiroNome())}` : "a gente";
    const t = {
      "compra-ok": ["Compra confirmada", `Recebemos seu pedido. Assim que o pagamento for confirmado, ${quem} prepara o envio e te manda o código de rastreio.`],
      "compra-pendente": ["Pagamento em análise", "Assim que o PagBank confirmar, a compra é concluída. Se pagou com Pix, isso costuma levar poucos minutos."],
      "compra-erro": ["Pagamento não concluído", "Nada foi cobrado. Você pode tentar de novo pela loja."]
    }[tipo];
    app.innerHTML = topo() + `<div class="msg"><h2>${t[0]}</h2><p>${t[1]}</p>${demo && tipo === "compra-pendente" ? '<p class="note">Modo demonstração: nenhum pagamento foi feito. O pedido aparece no painel.</p>' : ""}<a class="textlink" href="#${esc(CFG.secaoLoja)}">Voltar à loja</a></div>`;
  }

  /* ---------- barra de navegação ---------- */
  function tabbar() {
    let b = document.querySelector(".tabbar");
    if (!b) { b = document.createElement("div"); b.className = "tabbar"; document.body.append(b); }
    const h = hashAtual(), dest = secaoDestaque(), lojaSec = SECOES.find(ehLoja);
    const v = VITRINES.find(x => x.id === h);
    const itens = [["#", ICO.inicio, "Início", h === ""], ["#busca", ICO.busca, "Buscar", h.startsWith("busca")], ["#cupons", ICO.cupom, "Cupons", h === "cupons"]];
    if (dest) itens.push(["#" + dest.id, ICO.sacola, CONFIG.aba_rotulo || dest.titulo, h === dest.id || (v && v.secao === dest.id)]);
    else if (lojaSec) itens.push(["#" + lojaSec.id, ICO.sacola, lojaSec.titulo, h === lojaSec.id || h.startsWith("comprar-")]);
    b.innerHTML = `<a class="marca" href="#">${esc(PERFIL.nome)}</a><nav aria-label="Menu">${itens.map(([href, ic, t, at]) => `<a href="${esc(href)}" ${at ? 'aria-current="page"' : ""}>${ic}${esc(t)}</a>`).join("")}</nav>`;
  }

  /* ---------- animações ---------- */
  const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const obs = !calmo && "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("on"); obs.unobserve(e.target); } }), { rootMargin: "360px 0px 360px 0px", threshold: 0 }) : null;
  function animar(semEspera) {
    app.querySelectorAll("img:not([data-a])").forEach(img => {
      img.dataset.a = 1;
      const caixa = img.closest(".pic,.s-pics,.vcover,.post,.hero,.look-card");
      const ok = () => { img.classList.add("ok"); if (caixa) caixa.classList.remove("carrega"); };
      if (img.complete && img.naturalWidth) ok(); else { if (caixa) caixa.classList.add("carrega"); img.addEventListener("load", ok, { once: true }); img.addEventListener("error", ok, { once: true }); }
    });
    if (!obs) return;
    app.querySelectorAll(".section,.tk,.card,.vcard,.post,.coupon,.g-h,.sim").forEach(el => {
      if (el.dataset.r) return; el.dataset.r = 1;
      const i = semEspera ? 0 : Math.max(0, [...el.parentElement.children].indexOf(el)) % 4;
      el.style.setProperty("--d", (i * 0.03).toFixed(2) + "s"); el.classList.add("rev"); obs.observe(el);
    });
  }

  /* ---------- rotas ---------- */
  function pronto(novaPagina = true) {
    tabbar(); animar();
    if (novaPagina && !calmo) { app.classList.remove("entra"); void app.offsetWidth; app.classList.add("entra"); }
  }
  function atualizarMeta(titulo, desc) {
    document.title = titulo;
    const m = document.querySelector('meta[name="description"]');
    if (m && desc) m.setAttribute("content", desc);
  }
  function route() {
    const id = hashAtual();
    const sec = SECOES.find(x => x.id === id), g = GRUPOS.find(x => x.id === id), v = VITRINES.find(x => x.id === id);
    filtro = "Todos";
    if (id.startsWith("loja-")) { const c = [...new Set(todosProdutos().map(p => p.loja))].find(l => slug(l) === id.slice(5)); location.replace("#busca" + (c ? "=" + encodeURIComponent(c) : "")); return; }
    /* Seção que aponta para outro site: quem chega pelo endereço direto é levado para lá */
    if (sec && linkExterno(sec)) { location.replace(linkExterno(sec)); return; }
    const base = PERFIL.nome || "Fran Calheira";
    if (sec && ehLoja(sec)) {
      atualizarMeta(`${sec.titulo} · ${base}`, sec.descricao || `Peças disponíveis no ${sec.titulo} da ${base}.`);
      loja(sec);
    } else if (sec) {
      atualizarMeta(`${sec.titulo} · ${base}`, sec.descricao || `Looks e peças selecionadas em ${sec.titulo} na Vitrine da ${base}.`);
      secao(sec);
    } else if (g && SECOES.some(s => s.grupo === g.id)) {
      atualizarMeta(`${g.titulo} · ${base}`, g.descricao || `Coleção ${g.titulo} na Vitrine da ${base}.`);
      grupo(g);
    } else if (v) {
      atualizarMeta(`${v.titulo} · Vitrine ${base}`, `Confira as ${pecasTxt(v.produtos.length)} do look "${v.titulo}" provadas pela ${base}.`);
      vitrine(v);
    } else if (id.startsWith("busca")) {
      const q = id.includes("=") ? id.slice(id.indexOf("=") + 1) : "";
      atualizarMeta(q ? `Busca: ${q} · ${base}` : `Buscar peças · ${base}`, `Pesquise looks, roupas e links provados pela ${base}.`);
      busca(q);
    } else if (id === "cupons") {
      atualizarMeta(`Cupons de desconto · ${base}`, `Todos os cupons e códigos oficiais de vendedora da ${base} com cópia rápida.`);
      cupons();
    } else if (id.startsWith("comprar-")) {
      atualizarMeta(`Finalizar compra · ${base}`, `Finalize sua compra com segurança na Vitrine da ${base}.`);
      comprar(id.slice(8));
    } else if (["compra-ok", "compra-pendente", "compra-erro"].includes(id)) {
      atualizarMeta(`Status do pedido · ${base}`, `Acompanhe o status do seu pedido na Vitrine da ${base}.`);
      retorno(id);
    } else {
      if (id) history.replaceState(null, "", location.pathname + location.search);
      atualizarMeta(`${base} · Vitrine de Looks, Achadinhos, Desapego e Cupons`, `Vitrine oficial da ${base} (${PERFIL.arroba || "@fran.calheira"}): looks provados em corpo real, achadinhos, Desapego, grupos de ofertas e cupons.`);
      home();
    }
    pronto();
    window.scrollTo(0, 0);
    registrarVisita(hashAtual());
  }
  /* Só troca de tela depois que o conteúdo chegou; antes disso, abrir() cuida da primeira tela */
  let carregado = false;
  app.addEventListener("click", e => {
    const a = e.target.closest("a[data-ext]");
    if (a) registrarClique("", "loja", a.dataset.ext, a.dataset.ext);
  });
  addEventListener("hashchange", () => { if (carregado) route(); });
  addEventListener("scroll", () => document.body.classList.toggle("rolou", scrollY > 8), { passive: true });

  async function abrir() {
    try { await carregarSite(); }
    catch {
      app.innerHTML = `<div class="msg"><h2>Quase lá</h2><p>Não foi possível carregar a vitrine agora. Verifique sua internet e tente de novo.</p><button class="textlink" type="button" id="tentar">Tentar de novo</button></div>`;
      document.getElementById("tentar").onclick = abrir; return;
    }
    if (demo) document.body.insertAdjacentHTML("afterbegin", '<p class="demo-aviso">Modo demonstração, com dados de exemplo. <a href="painel/">Abrir o painel</a></p>');
    carregado = true;
    route();
  }
  abrir();
})();
