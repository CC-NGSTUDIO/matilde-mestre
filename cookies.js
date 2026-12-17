/* Aviso de cookies + preferências (modelo NG STUDIO, inspirado no da ClickHouse).
   Cada site define window.COOKIES em cookies-config.js, carregado antes deste arquivo (caminhos relativos à pasta dos dois):
   { chave, marca, politica, terceiros: [{ nome, categoria: "essenciais"|"desempenho"|"propaganda", papel, link }] }
   Guarda só a escolha, no armazenamento local. Outros scripts podem perguntar: cookiesPermitido("desempenho"). */
(() => {
  const C = window.COOKIES || {}, CHAVE = C.chave || "ck-escolha";
  const BASE = document.currentScript ? document.currentScript.src : location.href; // caminhos do config valem a partir da pasta deste arquivo
  const POL = new URL(C.politica || "privacidade.html#cookies", BASE).href, POL_PAG = POL.split("#")[0];
  const CATS = [
    { id: "essenciais", nome: "Essenciais", fixa: true,
      texto: "Fazem o site abrir e funcionar e guardam a sua resposta a este aviso. Sem eles a página não funciona, por isso ficam sempre ligados." },
    { id: "desempenho", nome: "Desempenho e análise",
      texto: "Contariam visitas e mostrariam quais partes do site são mais usadas. Este site não usa nenhum hoje: nada é medido, com ou sem esta opção. Se um dia usar, só liga com a sua permissão." },
    { id: "propaganda", nome: "Propaganda",
      texto: "Serviriam para mostrar anúncios e medir campanhas. Este site não tem nenhum: nada é enviado para anunciantes. Se um dia tiver, só liga com a sua permissão." },
  ];
  const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE)); } catch { return null; } };
  let escolha = ler();
  window.cookiesPermitido = (cat) => cat === "essenciais" || !!(escolha && escolha[cat]);
  const salvar = (des, pro) => {
    escolha = { v: 1, essenciais: true, desempenho: des, propaganda: pro, em: new Date().toISOString() };
    try { localStorage.setItem(CHAVE, JSON.stringify(escolha)); } catch {}
    dispatchEvent(new CustomEvent("cookies:mudou", { detail: escolha }));
    fecharAviso();
  };
  const el = (tag, attrs = {}, ...filhos) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) k === "texto" ? (e.textContent = v) : e.setAttribute(k, v);
    e.append(...filhos); return e;
  };
  const ICONE = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 3v14M10 3v14M16 3v14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="4" cy="12" r="2.2" fill="currentColor"/><circle cx="10" cy="6" r="2.2" fill="currentColor"/><circle cx="16" cy="11" r="2.2" fill="currentColor"/></svg>';
  const reduzido = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* 1. Aviso no canto */
  const aviso = el("aside", { class: "ck ck-aviso", "aria-label": "Aviso de cookies", hidden: "" });
  aviso.innerHTML = `<p>Este site usa só o necessário para funcionar e guarda a sua escolha neste aviso. Sem rastreamento e sem propaganda. <a href="${POL}">Saiba mais</a></p>
    <div class="ck-acoes"><button type="button" class="ck-btn ck-btn--cheio" data-ck="aceitar">Aceitar</button><button type="button" class="ck-btn" data-ck="dispensar">Dispensar</button></div>
    <button type="button" class="ck-link" data-ck="abrir">${ICONE}Preferências de cookies</button>`;
  function fecharAviso() { aviso.classList.remove("ck-mostra"); setTimeout(() => (aviso.hidden = true), reduzido ? 0 : 400); }

  /* 2. Janela de preferências */
  const janela = el("dialog", { class: "ck ck-janela", "aria-labelledby": "ck-titulo" });
  const marca = C.icone ? `<img src="${new URL(C.icone, BASE).href}" alt="" class="ck-marca">` : "";
  janela.innerHTML = `<div class="ck-topo">${marca}<h2 id="ck-titulo">Suas preferências de cookies</h2><button type="button" class="ck-x" data-ck="fechar" aria-label="Fechar">×</button></div>
    <div class="ck-corpo"><p class="ck-intro">Veja para que serve cada tipo de cookie e escolha o que pode ficar ligado. Você muda isso quando quiser, pelo link “Preferências de cookies” no rodapé. Detalhes na <a href="${POL}">política de cookies</a>.</p>
    <div class="ck-grade"><div class="ck-abas" role="tablist" aria-orientation="vertical" aria-label="Tipos de cookie"></div><div class="ck-paineis"></div></div></div>
    <div class="ck-pe"><button type="button" class="ck-btn" data-ck="recusar">Recusar opcionais</button><button type="button" class="ck-btn ck-btn--cheio" data-ck="salvar">Salvar escolhas</button></div>`;
  const abas = janela.querySelector(".ck-abas"), paineis = janela.querySelector(".ck-paineis"), chaves = {};
  CATS.forEach((c, i) => {
    const aba = el("button", { type: "button", role: "tab", id: "ck-aba-" + c.id, "aria-controls": "ck-p-" + c.id, "aria-selected": String(!i), tabindex: i ? "-1" : "0", class: "ck-aba" });
    aba.innerHTML = `<span class="ck-marcado" aria-hidden="true">✓</span>${c.nome}`;
    const p = el("section", { role: "tabpanel", id: "ck-p-" + c.id, "aria-labelledby": "ck-aba-" + c.id, class: "ck-painel" });
    if (i) p.hidden = true;
    const ch = el("button", { type: "button", role: "switch", class: "ck-chave", "aria-label": c.nome + (c.fixa ? ", sempre ligados" : ""), "aria-checked": String(!!c.fixa) });
    if (c.fixa) ch.disabled = true;
    chaves[c.id] = ch;
    ch.addEventListener("click", () => { ch.setAttribute("aria-checked", String(ch.getAttribute("aria-checked") !== "true")); marcar(); });
    const quem = (C.terceiros || []).filter((t) => t.categoria === c.id);
    const lista = quem.length ? el("div", { class: "ck-quem" }, ...quem.map((t) => {
      const d = el("details"); d.append(el("summary", { texto: t.nome }), el("p", { texto: t.papel }));
      if (t.link) d.append(el("a", { href: t.link, target: "_blank", rel: "noopener", texto: "Política de privacidade de " + t.nome.split(" (")[0] }));
      return d;
    })) : el("p", { class: "ck-nada", texto: "Nenhum serviço desta categoria é usado neste site." });
    p.append(el("div", { class: "ck-painel-topo" }, el("h3", { texto: c.nome }), ch), el("p", { texto: c.texto }), el("h4", { texto: "Quem usa" }), lista);
    abas.append(aba); paineis.append(p);
  });
  const marcar = () => CATS.forEach((c) => janela.querySelector("#ck-aba-" + c.id).classList.toggle("ck-ligada", chaves[c.id].getAttribute("aria-checked") === "true"));
  const irAba = (aba) => {
    abas.querySelectorAll("[role=tab]").forEach((a) => { const sim = a === aba; a.setAttribute("aria-selected", String(sim)); a.tabIndex = sim ? 0 : -1; janela.querySelector("#" + a.getAttribute("aria-controls")).hidden = !sim; });
    aba.focus();
  };
  abas.addEventListener("click", (e) => { const a = e.target.closest("[role=tab]"); if (a) irAba(a); });
  abas.addEventListener("keydown", (e) => {
    const todas = [...abas.querySelectorAll("[role=tab]")], i = todas.indexOf(document.activeElement);
    const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (k && i >= 0) { e.preventDefault(); irAba(todas[(i + k + todas.length) % todas.length]); }
  });
  const abrir = () => {
    CATS.forEach((c) => !c.fixa && chaves[c.id].setAttribute("aria-checked", String(!!(escolha && escolha[c.id]))));
    marcar(); janela.showModal();
  };

  /* 3. Botões */
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-ck]"); if (!b) return;
    const a = b.dataset.ck;
    if (a === "aceitar") salvar(true, true);
    else if (a === "dispensar") salvar(false, false);
    else if (a === "abrir") abrir();
    else if (a === "fechar") janela.close();
    else if (a === "recusar") { salvar(false, false); janela.close(); }
    else if (a === "salvar") { salvar(chaves.desempenho.getAttribute("aria-checked") === "true", chaves.propaganda.getAttribute("aria-checked") === "true"); janela.close(); }
  });
  janela.addEventListener("click", (e) => { if (e.target === janela) janela.close(); }); // clique fora fecha

  /* 4. Rodapé: link da política (se faltar) e o botão para mudar a escolha depois */
  function noRodape() {
    const pe = document.querySelector("footer"); if (!pe || pe.querySelector("[data-ck=abrir]")) return;
    const linha = el("p", { class: "ck-rodape" });
    if (![...pe.querySelectorAll("a")].some((a) => a.href.split("#")[0] === POL_PAG)) linha.append(el("a", { href: POL_PAG, texto: "Privacidade e cookies" }));
    const b = el("button", { type: "button", class: "ck-link", "data-ck": "abrir" }); b.innerHTML = ICONE + "Preferências de cookies";
    linha.append(b); pe.append(linha);
  }

  const iniciar = () => {
    document.body.append(aviso, janela); noRodape();
    if (escolha) return;
    const esperar = () => document.getElementById("carregando") ? setTimeout(esperar, 300) : setTimeout(() => {
      aviso.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => aviso.classList.add("ck-mostra")));
    }, 700);
    esperar();
  };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", iniciar) : iniciar();
})();
