(() => {
  const S = window.SITE || {};
  const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const celular = matchMedia("(max-width: 760px)").matches;
  const comMouse = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const economia = !!(navigator.connection && navigator.connection.saveData); // "economia de dados" ligada
  // Junta vários eventos (mouse/rolagem) em uma atualização por quadro de tela
  const porQuadro = (fn) => { let ultimo = null; return (ev) => { if (ultimo === null) requestAnimationFrame(() => { const e = ultimo; ultimo = null; fn(e); }); ultimo = ev; }; };


  /* ── Rolagem que toca o vídeo ─────────────────────────────────────────── */
  // Otimização: o laço só roda enquanto a abertura está na tela e o filme ainda
  // está alcançando a rolagem; parado, não gasta nada. Quadros baixam depois que
  // a página carregou, poucos por vez e com prioridade baixa.
  const cine = document.querySelector(".cine");
  const canvas = cine && cine.querySelector(".cine-canvas");
  const F = S.frames && (celular ? S.frames.mobile : S.frames.desktop);
  if (cine && canvas && F && F.total) {
    const ctx = canvas.getContext("2d", { alpha: false });
    const total = F.total;
    const src = (i) => F.padrao.replace("{n}", String(i + 1).padStart(4, "0"));
    const quadros = new Array(total);
    const momentos = [...cine.querySelectorAll(".momento")].map((el) => ({
      el, de: parseFloat(el.dataset.de || 0), ate: parseFloat(el.dataset.ate || 1), ativo: null,
    }));
    const fundo = getComputedStyle(document.body).backgroundColor;
    let alvo = 0, atual = 0, desenhado = -1, rodando = false, naTela = true, andou = null;
    let topo = 0, curso = 1, larg = 0, alt = 0;

    const pronto = (i) => { const q = quadros[i]; return q && q.complete && q.naturalWidth; };
    const maisProximo = (i) => {
      for (let d = 0; d < total; d++) {
        if (pronto(i - d)) return i - d;
        if (pronto(i + d)) return i + d;
      }
      return -1;
    };

    function desenhar(i, forcar) {
      const j = maisProximo(i);
      if (j < 0 || (j === desenhado && !forcar)) return;
      const img = quadros[j];
      const cw = canvas.width, ch = canvas.height;
      const escala = Math.max(cw / img.naturalWidth, ch / img.naturalHeight); // "cover"
      const w = img.naturalWidth * escala, h = img.naturalHeight * escala;
      ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
      desenhado = j;
    }

    const carregar = (i, prioridade) => new Promise((feito) => {
      if (quadros[i]) return feito();
      const img = new Image();
      img.decoding = "async";
      if (prioridade) img.fetchPriority = prioridade;
      img.onload = () => { if (!rodando) desenhar(Math.round(atual)); feito(); };
      img.onerror = feito;
      img.src = src(i);
      quadros[i] = img;
    });

    // Passadas (1 a cada 8, depois 1 a cada 4…) para cobrir o filme inteiro cedo
    carregar(0, "high");
    if (!reduzir && !economia) {
      const fila = [];
      for (const passo of [8, 4, 2, 1]) for (let i = 0; i < total; i += passo) if (!fila.includes(i)) fila.push(i);
      let k = 0;
      const trabalhador = async () => { while (k < fila.length) await carregar(fila[k++], "low"); };
      const comecar = () => { for (let n = 0; n < (celular ? 3 : 4); n++) trabalhador(); };
      if (document.readyState === "complete") comecar();
      else addEventListener("load", comecar, { once: true });
    }

    const medir = () => {
      topo = cine.getBoundingClientRect().top + scrollY;
      curso = Math.max(1, cine.offsetHeight - innerHeight);
    };
    const ajustar = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
      if (w === larg && h === alt) return; // barra do navegador do celular sobe/desce: nada muda
      larg = canvas.width = w; alt = canvas.height = h;
      ctx.fillStyle = fundo; ctx.fillRect(0, 0, w, h);
      desenhar(Math.round(atual), true);
    };
    const progresso = () => Math.min(1, Math.max(0, (scrollY - topo) / curso));

    const atualizarMomentos = (p) => {
      for (const m of momentos) {
        const ativo = p >= m.de && (p < m.ate || (m.ate >= 1 && p >= 1));
        if (ativo !== m.ativo) { m.ativo = ativo; m.el.classList.toggle("ativo", ativo); }
      }
      const a = p > 0.02;
      if (a !== andou) { andou = a; cine.classList.toggle("andou", a); }
    };

    const passo = () => {
      alvo = progresso() * (total - 1);
      atual += (alvo - atual) * 0.18; // suaviza: sensação de filme, não de slide
      if (Math.abs(alvo - atual) < 0.05) atual = alvo;
      desenhar(Math.round(atual));
      atualizarMomentos(atual / (total - 1));
      if (atual !== alvo && naTela) requestAnimationFrame(passo);
      else rodando = false;
    };
    const acordar = () => {
      if (rodando || !naTela || reduzir) return;
      rodando = true;
      requestAnimationFrame(passo);
    };

    medir();
    ajustar();
    if (reduzir) atualizarMomentos(0);
    else {
      atualizarMomentos(progresso());
      acordar();
      addEventListener("scroll", acordar, { passive: true });
    }
    addEventListener("resize", porQuadro(() => { medir(); ajustar(); acordar(); }));
    addEventListener("load", medir, { once: true });
    new IntersectionObserver(([e]) => {
      naTela = e.isIntersecting;
      cine.classList.toggle("fora", !naTela); // pausa a faixa de marcas fora da tela
      acordar();
    }).observe(cine);
  }

  /* ── Parallax leve nas artes (só PC com mouse; no celular a arte fica parada) */
  const artes = reduzir || !comMouse || innerWidth <= 860 ? [] : [...document.querySelectorAll(".arte")];
  if (artes.length) {
    const visiveis = new Set();
    const ioArte = new IntersectionObserver((es) => {
      es.forEach((e) => {
        const a = e.target.querySelector(".arte");
        if (e.isIntersecting) visiveis.add(a); else visiveis.delete(a);
      });
      requestAnimationFrame(mover); // posição inicial ao entrar na tela
    });
    artes.forEach((a) => { a.classList.add("parallax"); ioArte.observe(a.parentElement); });
    const mover = () => {
      for (const a of visiveis) {
        const r = a.parentElement.getBoundingClientRect();
        const c = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
        a.style.transform = `translate3d(0, ${(c * -60).toFixed(1)}px, 0) scale(1.08)`;
      }
    };
    addEventListener("scroll", porQuadro(() => visiveis.size && mover()), { passive: true });
  }

  /* ── Topo, revelar e ano ──────────────────────────────────────────────── */
  const topo = document.querySelector(".topo");
  const whats = document.querySelector(".whats");
  let formNaTela = false; // o botão flutuante se recolhe para não cobrir o "Enviar"
  const aoRolar = () => {
    topo && topo.classList.toggle("rolou", scrollY > 40);
    whats && whats.classList.toggle("visivel", scrollY > innerHeight * 0.6 && !formNaTela);
  };
  const formEl = document.querySelector(".form");
  if (formEl) new IntersectionObserver(([e]) => { formNaTela = e.isIntersecting; aoRolar(); }).observe(formEl);
  addEventListener("scroll", aoRolar, { passive: true });
  aoRolar();

  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("visto"); io.unobserve(e.target); }
  }), { threshold: 0.18 });
  document.querySelectorAll(".revelar").forEach((el) => io.observe(el));
  document.querySelectorAll("[data-ano]").forEach((el) => (el.textContent = new Date().getFullYear()));

  /* ── WhatsApp ─────────────────────────────────────────────────────────── */
  if (S.whatsapp) {
    const num = String(S.whatsapp.numero || "").replace(/\D/g, "");
    const link = `https://wa.me/${num}?text=${encodeURIComponent(S.whatsapp.mensagem || "")}`;
    document.querySelectorAll(".whats, .js-whats").forEach((a) => (a.href = link));
  }

  /* ── Faixa de marcas: repete até cobrir a tela e duplica para girar sem emenda */
  document.querySelectorAll(".marcas-trilho").forEach((trilho) => {
    const lista = trilho.querySelector(".marcas-lista");
    if (!lista) return;
    const originais = [...lista.children];
    let voltas = 0;
    while (lista.scrollWidth < innerWidth * 1.1 && voltas++ < 6) {
      originais.forEach((li) => { const c = li.cloneNode(true); c.setAttribute("aria-hidden", "true"); lista.appendChild(c); });
    }
    const copia = lista.cloneNode(true);
    copia.setAttribute("aria-hidden", "true");
    trilho.appendChild(copia);
  });

  /* ── Serviços: faixa que corre por cima do item no hover ─────────────── */
  // Só existe com mouse (no toque não há hover) e só é montada quando a lista
  // se aproxima da tela; a animação fica pausada até o mouse passar por cima.
  const acordeao = document.querySelector(".acordeao");
  if (acordeao && comMouse && !reduzir) {
    const montarFaixas = () => document.querySelectorAll(".itens li").forEach((li) => {
      const nome = li.querySelector(".item-nome");
      if (!nome) return;
      const faixa = document.createElement("span");
      faixa.className = "item-faixa";
      faixa.setAttribute("aria-hidden", "true");
      const trilho = document.createElement("span");
      trilho.className = "item-faixa-trilho";
      const pedaco = `<span>${nome.textContent}<img src="assets/avatar.webp" alt="" width="30" height="30"></span>`;
      trilho.innerHTML = pedaco.repeat(16);
      faixa.appendChild(trilho);
      li.appendChild(faixa);
    });
    const ioFaixa = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { ioFaixa.disconnect(); montarFaixas(); }
    }, { rootMargin: "400px 0px" });
    ioFaixa.observe(acordeao);
  }

  /* ── "Iniciar um projeto" leva ao formulário e já coloca o cursor no nome */
  document.querySelectorAll('a[href="#f-nome"]').forEach((a) => a.addEventListener("click", (ev) => {
    const campo = document.getElementById("f-nome");
    if (!campo) return;
    ev.preventDefault();
    campo.closest(".painel").scrollIntoView({ behavior: reduzir ? "auto" : "smooth", block: "center" });
    setTimeout(() => campo.focus({ preventScroll: true }), reduzir ? 0 : 700);
  }));

  /* ── Efeitos de mouse (só em telas com mouse) ────────────────────────── */
  if (!reduzir && comMouse) {
    // Cada efeito atualiza no máximo uma vez por quadro de tela (o mouse dispara bem mais)
    // Luz que segue o cursor dentro dos blocos de vidro
    // (fora da lista de serviços: lá a caixa é grande e a faixa roxa já reage ao mouse)
    document.querySelectorAll(".painel:not(.acordeao)").forEach((p) => p.addEventListener("pointermove", porQuadro((ev) => {
      const r = p.getBoundingClientRect();
      p.style.setProperty("--mx", `${ev.clientX - r.left}px`);
      p.style.setProperty("--my", `${ev.clientY - r.top}px`);
    })));
    // Botões magnéticos: puxam levemente na direção do cursor
    document.querySelectorAll(".botao, .whats, .menu-cta").forEach((b) => {
      let dentro = false;
      b.addEventListener("pointerenter", () => (dentro = true));
      b.addEventListener("pointermove", porQuadro((ev) => {
        if (!dentro) return;
        const r = b.getBoundingClientRect();
        const x = (ev.clientX - r.left - r.width / 2) / r.width;
        const y = (ev.clientY - r.top - r.height / 2) / r.height;
        b.style.translate = `${(x * 10).toFixed(1)}px ${(y * 8).toFixed(1)}px`;
      }));
      b.addEventListener("pointerleave", () => { dentro = false; b.style.translate = ""; });
    });
    // Imagens do portfólio inclinam de leve acompanhando o cursor
    document.querySelectorAll(".peca").forEach((p) => {
      let dentro = false;
      p.addEventListener("pointerenter", () => (dentro = true));
      p.addEventListener("pointermove", porQuadro((ev) => {
        if (!dentro) return;
        const r = p.getBoundingClientRect();
        const x = (ev.clientX - r.left) / r.width - 0.5, y = (ev.clientY - r.top) / r.height - 0.5;
        p.style.transform = `perspective(1000px) rotateX(${(-y * 4).toFixed(2)}deg) rotateY(${(x * 5).toFixed(2)}deg) translateY(-6px)`;
      }));
      p.addEventListener("pointerleave", () => { dentro = false; p.style.transform = ""; });
    });
  }

  /* ── Formulário → e-mail ──────────────────────────────────────────────── */
  const form = document.querySelector(".form");
  if (form && S.contato) {
    const status = form.querySelector(".form-status");
    const botao = form.querySelector("button[type=submit]");
    const avisar = (txt, tipo) => { status.textContent = txt; status.className = `form-status campo--inteiro ${tipo || ""}`; };

    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (form.elements._honey.value) return; // robô
      let valido = true;
      form.querySelectorAll("[required]").forEach((c) => {
        const ok = c.type === "email" ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.value) : c.value.trim().length > 1;
        c.closest(".campo").classList.toggle("erro", !ok);
        if (!ok) valido = false;
      });
      if (!valido) return avisar("Confira os campos destacados.", "falha");

      const dados = Object.fromEntries(new FormData(form));
      delete dados._honey;
      const assunto = S.contato.assunto || `Novo contato pelo site ${S.nome || ""}`;
      let url, corpo;
      if (S.contato.web3formsChave) {
        url = "https://api.web3forms.com/submit";
        corpo = { access_key: S.contato.web3formsChave, subject: assunto, from_name: S.nome, ...dados };
      } else {
        url = `https://formsubmit.co/ajax/${encodeURIComponent(S.contato.email)}`;
        corpo = { _subject: assunto, _template: "table", _captcha: "false", ...dados };
      }

      botao.disabled = true;
      avisar("Enviando…");
      try {
        const r = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(corpo),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || j.success === false || j.success === "false") throw new Error(j.message || r.status);
        form.reset();
        avisar("Recebemos seu contato. Em breve falamos com você.", "ok");
      } catch (e) {
        console.warn("Falha no envio do formulário:", e);
        avisar("Não foi possível enviar agora. Chame a gente no WhatsApp.", "falha");
      } finally {
        botao.disabled = false;
      }
    });
  }
})();
