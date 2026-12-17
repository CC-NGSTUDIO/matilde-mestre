(() => {
  const S = window.SITE || {};
  const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const comMouse = matchMedia("(hover: hover) and (pointer: fine)").matches;
  // Junta vários eventos (mouse/rolagem) em uma atualização por quadro de tela
  const porQuadro = (fn) => { let ultimo = null; return (ev) => { if (ultimo === null) requestAnimationFrame(() => { const e = ultimo; ultimo = null; fn(e); }); ultimo = ev; }; };


  /* ── Abertura: folha roxa com um rasgo na diagonal, comandada pela rolagem ─ */
  // Tudo desenhado no canvas, sem vídeo. Em cima da folha, o M em rascunho (pontos e alças);
  // por baixo, o mesmo M pronto. O rasgo abre com o mouse ou arrastando; na rolagem, a folha sai inteira.
  const cine = document.querySelector(".cine");
  const canvas = cine && cine.querySelector(".cine-canvas");
  if (cine && canvas) {
    const palco = cine.querySelector(".cine-palco");
    const emPe = matchMedia("(max-width: 860px) and (min-height: 501px), (max-width: 600px)"); // M em cima, texto embaixo (a mesma regra está no CSS)
    const ctx = canvas.getContext("2d", { alpha: false });
    const css = getComputedStyle(document.documentElement);
    const ROXO = css.getPropertyValue("--acento").trim(), LILAS = css.getPropertyValue("--fundo").trim();
    const momentos = [...cine.querySelectorAll(".momento")].map((el) => ({
      el, de: parseFloat(el.dataset.de || 0), ate: parseFloat(el.dataset.ate || 1), ativo: null,
    }));
    const limita = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const faixa = (p, a, b) => { const t = limita((p - a) / (b - a)); return t * t * (3 - 2 * t); };

    /* O M (vetorizado da logo oficial): 27 pontos de ancoragem com as alças de Bézier */
    const DESENHO = "M490.5 476.8L341 476.8C357.1 422.2 368.5 371.7 372 320.5C374.7 281.1 373.2 241.1 373.2 195.7C387.7 185 398 179.4 416.6 172.8L372.6 172.8C357.9 203.3 345 229 333.5 255.2C327.6 268.6 323 282.6 317 296C304.4 324.6 289.9 352.5 274.5 385.1C217.8 388.8 188.9 424.7 166.8 475.3C169.1 372.1 119.2 244.9 78.6 148.6C75.3 182.7 76.2 210.1 76.2 237.4C76.2 264.4 75.2 291.5 77 318.4C80.7 370.2 92.2 421.5 108.9 476.8L-0.2 476.8C12.9 430.2 23.2 388.1 28.4 345.5C32.3 313.3 31.8 281 31.8 248.7C31.8 225.7 32.6 202.6 31.8 179.7C29.8 121.3 19.9 61.3 0.1 0.6L153.8 0.6C138.9 106 196.2 252 237.1 349.7C282.3 267.6 336 158.6 345.8 72.2C348.3 49.9 347.4 27.5 342 0.6L490.4 0.6C472.3 58 461.8 112.2 458.4 167.1C456.7 194.6 457.9 222.6 457.9 250.1C457.9 283.2 457.4 316.1 461.8 348.9C467.3 390.6 477.5 431.4 490.5 476.8Z";
    const LM = 490, AM = 477;
    const pontos = [], trechos = [];
    for (const [, tipo, nums] of DESENHO.matchAll(/([MLC])([^MLCZ]+)/g)) {
      const n = nums.trim().split(/\s+/).map(Number), [x, y] = n.slice(-2);
      if (tipo === "M") { pontos.push({ x, y }); continue; }
      const de = pontos.length - 1, fecha = Math.hypot(x - pontos[0].x, y - pontos[0].y) < 1;
      if (!fecha) pontos.push({ x, y });
      trechos.push({ de, para: fecha ? 0 : pontos.length - 1, c: tipo === "C" ? n.slice(0, 4) : null });
    }
    pontos.forEach((p) => Object.assign(p, { dx: 0, dy: 0, vx: 0, vy: 0 }));
    const px = (p) => p.x + p.dx, py = (p) => p.y + p.dy;
    const contorno = () => { // as alças acompanham o ponto a que pertencem
      const c = new Path2D();
      c.moveTo(px(pontos[0]), py(pontos[0]));
      for (const t of trechos) {
        const a = pontos[t.de], b = pontos[t.para];
        if (t.c) c.bezierCurveTo(t.c[0] + a.dx, t.c[1] + a.dy, t.c[2] + b.dx, t.c[3] + b.dy, px(b), py(b));
        else c.lineTo(px(b), py(b));
      }
      c.closePath();
      return c;
    };
    const medida = document.createElementNS("http://www.w3.org/2000/svg", "path");
    medida.setAttribute("d", DESENHO);
    const PERIMETRO = medida.getTotalLength();

    let alvo = 0, atual = 0, rodando = false, naTela = true, andou = null, antes = 0, inicio = 0;
    let topo = 0, curso = 1, L = 0, A = 0, dpr = 1, escala = 1, ox = 0, oy = 0, largo = true, hFim = 1, yFim = 0;
    let entrada = reduzir ? 1 : 0, corre = reduzir ? 1 : 0; // o M se desenha; depois o rasgo corre pela folha
    let T = { e: 1, x: 0, y: 0 }; // posição do M pronto neste quadro
    const mouse = { x: 0, y: 0, quando: -1e9 };

    /* O rasgo: uma linha diagonal com borda de papel. Lado 0 = folha de cima, lado 1 = folha de baixo */
    const NOS = 48, PASSO = 5, LONGE = 6000;
    const lados = [0, 1].map(() => ({ v: new Float32Array(NOS), vel: new Float32Array(NOS), abre: 0, fim: 0, limite: 0 }));
    const R = { x: 0, y: 0, dx: 1, dy: 0, nx: 0, ny: 1, comp: 1, borda: [], fibra: [[], []] };
    let arrasto = null;
    const acaso = (i, s) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
    const ruido = (t, s) => { const i = Math.floor(t), f = t - i, k = f * f * (3 - 2 * f); return acaso(i, s) * (1 - k) + acaso(i + 1, s) * k; };
    const riscarRasgo = () => {
      let pe = L * 0.2; // onde o rasgo começa embaixo; em tela baixa ele vai para a direita até não passar sob o texto
      for (const { el } of momentos) {
        if (el.matches(".momento--fim")) continue;
        const dir = el.offsetLeft + el.querySelector("p:last-child").offsetWidth + 70, q = (A - el.offsetTop - el.offsetHeight / 2) / (A * 0.88);
        pe = Math.max(pe, (dir - L * q) / (1 - q));
      }
      const [ax, ay, bx, by] = largo ? [pe, A, L, A * 0.12] : [0, A * 0.5, L, A * 0.12];
      const c = Math.hypot(bx - ax, by - ay), sobra = 120;
      Object.assign(R, { dx: (bx - ax) / c, dy: (by - ay) / c, comp: c + sobra * 2 });
      R.nx = -R.dy; R.ny = R.dx; R.x = ax - R.dx * sobra; R.y = ay - R.dy * sobra;
      const n = Math.ceil(R.comp / PASSO) + 1, f = largo ? 1 : 0.65;
      R.borda = Array.from({ length: n }, (_, i) => { const s = i * PASSO; return f * (13 * ruido(s / 110, 1) + 6 * ruido(s / 34, 2) + 2.6 * ruido(s / 11, 3)); });
      R.fibra = [4, 5].map((k) => Array.from({ length: n }, (_, i) => { const s = i * PASSO; return f * (9 + 7 * ruido(s / 60, k) + 4 * ruido(s / 17, k + 2) + 2 * ruido(s / 6, k + 4)); }));
      lados.forEach((l, i) => {
        l.fim = Math.max(...[[0, 0], [L, 0], [0, A], [L, A]].map(([x, y]) => ((x - R.x) * R.nx + (y - R.y) * R.ny) * (i ? 1 : -1))) + 90;
        l.limite = i === (largo ? 0 : 1) ? (largo ? 80 : 34) : (largo ? 300 : 130); // o lado do texto abre pouco
      });
    };
    const meia = (s) => { // meia abertura em repouso, correndo da ponta de baixo até a de cima
      const u = limita(s / R.comp), r = faixa(corre * 1.35 - u, 0, 0.35);
      return { r, h: (7 + 30 * Math.sin(Math.PI * Math.pow(u, 0.8))) * (largo ? 1 : 0.55) * r - (1 - r) };
    };
    const mola1 = (l, s) => { const t = limita(s / R.comp) * (NOS - 1), i = Math.min(NOS - 2, Math.floor(t)); return l.v[i] + (l.v[i + 1] - l.v[i]) * (t - i); };
    const folha = (lado, comFibra) => { // contorno de uma metade da folha (com a fibra branca, ou só a parte roxa)
      const c = new Path2D(), l = lados[lado], sinal = lado ? 1 : -1;
      const ponto = (s, d, ini) => { const x = R.x + R.dx * s + R.nx * d, y = R.y + R.dy * s + R.ny * d; ini ? c.moveTo(x, y) : c.lineTo(x, y); };
      for (let i = 0; i < R.borda.length; i++) {
        const s = i * PASSO, { r, h } = meia(s);
        const d = R.borda[i] + sinal * (Math.max(h + mola1(l, s) * r, -1) + l.abre) - (comFibra ? sinal * Math.max(0, R.fibra[lado][i]) * r : 0);
        if (!i) ponto(-LONGE, d, true);
        ponto(s, d);
        if (i === R.borda.length - 1) ponto(s + LONGE, d);
      }
      ponto(R.comp + LONGE, sinal * LONGE); ponto(-LONGE, sinal * LONGE);
      c.closePath();
      return c;
    };
    const noRasgo = (x, y) => { // onde o ponteiro está em relação ao rasgo
      const s = (x - R.x) * R.dx + (y - R.y) * R.dy, i = limita(Math.round(s / PASSO), 0, R.borda.length - 1);
      const d = (x - R.x) * R.nx + (y - R.y) * R.ny - R.borda[i], h = meia(s).h, lado = d < 0 ? 0 : 1;
      return { u: s / R.comp, d, lado, perto: corre === 1 && lados[lado].abre < 1 && Math.abs(d) < h + mola1(lados[lado], s) + 40 };
    };

    /* Textura de papel: um azulejo pequeno, feito uma vez */
    const papel = (() => {
      const q = document.createElement("canvas"); q.width = q.height = 220;
      const c = q.getContext("2d"), im = c.createImageData(220, 220);
      for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 13; }
      c.putImageData(im, 0, 0);
      return ctx.createPattern(q, "repeat");
    })();

    /* O cursor "Matilde" ajusta os pontos do M e, de vez em quando, puxa o rasgo: mostra que dá para mexer */
    const AJUSTES = [{ u: 0.44, puxa: 1 }, [15, -46, -34], [4, 40, 30], { u: 0.62, puxa: 1 }, [9, -38, 34], [24, 38, -12]];
    const bot = { voltas: 0, i: 0, t: 0, x: 0, y: 0, x0: 0, y0: 0, vis: 0 };
    const suave = (t) => 1 - Math.pow(1 - limita(t), 4);
    const moverBot = (dt) => { // tudo em pixels da tela
      const a = AJUSTES[bot.i], p = !a.puxa && pontos[a[0] % pontos.length], q = largo ? 110 : 52;
      const s = a.u * R.comp, h = a.puxa && meia(s).h + 6;
      const bx = p ? T.x + p.x * T.e : R.x + R.dx * s + R.nx * h, by = p ? T.y + p.y * T.e : R.y + R.dy * s + R.ny * h;
      const vx = p ? a[1] * T.e : R.nx * q, vy = p ? a[2] * T.e : R.ny * q;
      bot.t += dt;
      const ida = suave(bot.t / 0.9), puxa = faixa(bot.t, 1, 1.8);
      bot.x = bot.x0 + (bx - bot.x0) * ida + vx * puxa;
      bot.y = bot.y0 + (by - bot.y0) * ida + vy * puxa;
      const pega = bot.t > 1 && (p ? { p, x: a[1] * puxa, y: a[2] * puxa } : { u: a.u, q: q * puxa });
      if (bot.t > 2.5 && bot.i === AJUSTES.length - 1) bot.voltas++; // depois de 2 voltas (30 s) sem ninguém mexer, descansa
      if (bot.t > 2.5) Object.assign(bot, { i: (bot.i + 1) % AJUSTES.length, t: 0, x0: bot.x, y0: bot.y });
      return pega;
    };
    const molas = (dt, livre, agora) => { // pontos do M e bordas do rasgo voltam ao lugar como molas
      const meu = agora - mouse.quando < 2500 || arrasto; // o visitante está mexendo
      const age = livre && !meu && corre === 1 && bot.voltas < 2, pega = age ? moverBot(dt) : null;
      bot.vis += ((age ? 1 : 0) - bot.vis) * Math.min(1, dt * 8);
      const mx = (mouse.x - T.x) / T.e, my = (mouse.y - T.y) / T.e;
      let mexendo = 0;
      for (const p of pontos) {
        let tx = 0, ty = 0;
        if (pega && pega.p === p) { tx = pega.x; ty = pega.y; }
        else if (meu && !arrasto) {
          const x = mx - p.x, y = my - p.y, f = 1 - Math.hypot(x, y) / 130;
          if (f > 0) { tx = x * f * 0.6; ty = y * f * 0.6; }
        }
        p.vx += ((tx - p.dx) * 190 - p.vx * 15) * dt; p.vy += ((ty - p.dy) * 190 - p.vy * 15) * dt;
        p.dx += p.vx * dt; p.dy += p.vy * dt;
        mexendo = Math.max(mexendo, Math.abs(p.dx) + Math.abs(p.vx) + Math.abs(p.dy) + Math.abs(p.vy));
      }
      const m = meu && !arrasto && noRasgo(mouse.x, mouse.y);
      lados.forEach((l, lado) => {
        for (let i = 0; i < NOS; i++) {
          const u = i / (NOS - 1), sino = (c, larg) => Math.exp(-(((u - c) / larg) ** 2));
          let a = 0;
          if (arrasto) a = arrasto.lado === lado ? arrasto.q * sino(arrasto.u, 0.13) : 0;
          else if (pega && pega.q) a = lado === (largo ? 1 : 0) ? pega.q * sino(pega.u, 0.12) : 0;
          else if (m && lados[0].abre + lados[1].abre < 1) a = (largo ? 34 : 18) * Math.exp(-((m.d / 120) ** 2)) * sino(m.u, 0.1);
          l.vel[i] += ((a - l.v[i]) * 150 - l.vel[i] * (arrasto ? 22 : 9)) * dt;
          l.v[i] += l.vel[i] * dt;
          mexendo = Math.max(mexendo, Math.abs(l.v[i]) + Math.abs(l.vel[i]));
        }
      });
      return mexendo > 0.05;
    };

    const rascunho = (m, e) => { // contorno, alças e pontos de ancoragem, desenhados na folha
      ctx.fillStyle = `rgb(255 255 255 / ${0.07 * entrada})`; ctx.fill(m);
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2 / e;
      ctx.setLineDash(entrada < 1 ? [PERIMETRO * entrada, PERIMETRO] : []);
      ctx.stroke(m);
      ctx.setLineDash([]);
      const doMouse = performance.now() - mouse.quando < 2500;
      const hx = ((doMouse ? mouse.x : bot.x) - ox) / e, hy = ((doMouse ? mouse.y : bot.y) - oy) / e;
      const forca = (q) => reduzir ? 0.5 : limita(1.25 - Math.hypot(hx - px(q), hy - py(q)) / 150);
      ctx.lineWidth = 1.25 / e;
      const alca = (q, x, y) => {
        const f = forca(q);
        if (f < 0.03 || entrada < 1) return;
        ctx.globalAlpha = f;
        ctx.beginPath(); ctx.moveTo(px(q), py(q)); ctx.lineTo(x + q.dx, y + q.dy); ctx.stroke();
        ctx.beginPath(); ctx.arc(x + q.dx, y + q.dy, 4 / e, 0, 7); ctx.fillStyle = "#fff"; ctx.fill();
      };
      for (const t of trechos) if (t.c) { alca(pontos[t.de], t.c[0], t.c[1]); alca(pontos[t.para], t.c[2], t.c[3]); }
      const lado = 9 / e;
      pontos.forEach((q, i) => {
        ctx.globalAlpha = limita(entrada * 1.25 * pontos.length - i);
        ctx.fillStyle = forca(q) > 0.9 && !reduzir ? "#fff" : ROXO;
        ctx.beginPath(); ctx.rect(px(q) - lado / 2, py(q) - lado / 2, lado, lado); ctx.fill(); ctx.stroke();
      });
      ctx.globalAlpha = 1;
    };

    const desenhar = (p) => {
      const base = () => ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // 1º abre o lado que não tem texto; depois sai o outro e o M pronto sobe, como assinatura
      lados[largo ? 1 : 0].abre = faixa(p, 0.22, 0.4) * lados[largo ? 1 : 0].fim;
      lados[largo ? 0 : 1].abre = faixa(p, 0.6, 0.78) * lados[largo ? 0 : 1].fim;
      const z = faixa(p, 0.66, 0.84), eFim = hFim / AM, e = escala + (eFim - escala) * z;
      T = { e, x: ox + (L / 2 - (LM * eFim) / 2 - ox) * z, y: oy + (yFim - oy) * z };
      const m = contorno();

      // Por baixo da folha: o lilás da página e o M pronto
      base(); ctx.fillStyle = LILAS; ctx.fillRect(0, 0, L, A);
      ctx.setTransform(dpr * e, 0, 0, dpr * e, dpr * T.x, dpr * T.y);
      ctx.fillStyle = ROXO; ctx.fill(m);
      base();

      const visiveis = [0, 1].filter((i) => lados[i].abre < lados[i].fim - 1);
      const fibras = visiveis.map((i) => folha(i, true));
      ctx.save(); ctx.translate(0, 5); // sombra das bordas sobre o que está embaixo
      ctx.lineJoin = "round"; ctx.strokeStyle = "rgb(40 8 130 / .017)"; // muitas camadas fracas: sombra lisa, sem degraus
      for (let w = 48; w > 3; w -= 4) { ctx.lineWidth = w; fibras.forEach((f) => ctx.stroke(f)); }
      ctx.restore();
      const tinta = ctx.createLinearGradient(0, 0, L, A);
      tinta.addColorStop(0, "#6023E4"); tinta.addColorStop(0.5, ROXO); tinta.addColorStop(1, "#420AB4");
      visiveis.forEach((i, k) => {
        const roxa = folha(i, false), sinal = i ? 1 : -1;
        ctx.fillStyle = "#FBF9FF"; ctx.fill(fibras[k]);
        ctx.fillStyle = tinta; ctx.fill(roxa);
        ctx.save(); ctx.clip(roxa);
        ctx.fillStyle = papel; ctx.fillRect(0, 0, L, A);
        ctx.strokeStyle = "rgb(255 255 255 / .16)"; ctx.lineWidth = 5; ctx.stroke(roxa); // a borda levanta e pega luz
        ctx.translate(ox + R.nx * sinal * lados[i].abre, oy + R.ny * sinal * lados[i].abre); ctx.scale(escala, escala);
        rascunho(m, escala);
        ctx.restore();
      });

      if (bot.vis > 0.02 && !reduzir) {
        ctx.save(); ctx.translate(bot.x, bot.y);
        ctx.globalAlpha = bot.vis;
        ctx.fillStyle = "#1D1D1F"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.lineJoin = "round";
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(19, 10); ctx.lineTo(10.5, 12); ctx.lineTo(6.5, 20); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.font = "600 13px Manrope, system-ui, sans-serif";
        const w = ctx.measureText("Matilde").width + 20, x = Math.min(17, L - 8 - w - bot.x); // a etiqueta não sai da tela
        ctx.fillStyle = "#0C0618"; ctx.beginPath(); ctx.roundRect(x, 22, w, 26, 13); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.textBaseline = "middle"; ctx.fillText("Matilde", x + 10, 35.5);
        ctx.restore();
      }
    };

    const medir = () => {
      topo = cine.getBoundingClientRect().top + scrollY;
      curso = Math.max(1, cine.offsetHeight - innerHeight);
      L = canvas.clientWidth; A = canvas.clientHeight; largo = !emPe.matches;
      const d = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(L * d), h = Math.round(A * d);
      if (w !== canvas.width || h !== canvas.height) { canvas.width = w; canvas.height = h; }
      dpr = d;
      const cab = 92, alto = (A - 32 - cab) * (largo ? 1 : A < 640 ? 0.48 : 0.58); // PC: M à direita do texto; celular: M em cima
      escala = Math.min((alto * (largo ? 0.86 : 0.88)) / AM, (L * (largo ? 0.43 : 0.8)) / LM);
      ox = (largo ? L * 0.715 : L / 2) - (LM * escala) / 2; oy = cab + (alto - AM * escala) / 2;
      T = { e: escala, x: ox, y: oy };
      // O M final fica logo acima do último título, sem encostar nele nem na barra
      const fim = cine.querySelector(".momento--fim"), titulo = fim.offsetTop - fim.offsetHeight / 2 + fim.querySelector(".destaque").offsetTop, vao = Math.max(18, A * 0.06);
      hFim = limita(titulo - vao - 80, 24, A * 0.14); yFim = titulo - vao - hFim;
      riscarRasgo();
    };
    const progresso = () => limita((scrollY - topo) / curso);
    const atualizarMomentos = (p) => {
      for (const m of momentos) {
        const ativo = p >= m.de && (p < m.ate || m.ate >= 1);
        if (ativo !== m.ativo) { m.ativo = ativo; m.el.classList.toggle("ativo", ativo); m.el.inert = !ativo; }
      }
      const a = p > 0.02;
      if (a !== andou) { andou = a; cine.classList.toggle("andou", a); }
    };

    const passo = (agora) => {
      const dt = Math.min(1 / 30, (agora - antes) / 1000 || 0); antes = agora;
      if (corre < 1 && !document.documentElement.classList.contains("cg-on")) { // espera a tela de abertura sair
        inicio = inicio || agora;
        entrada = faixa(agora - inicio, 0, 1500); corre = faixa(agora - inicio, 900, 2100);
        bot.x = bot.x0 = L * 0.9; bot.y = bot.y0 = A * 0.9;
      }
      alvo = progresso();
      atual += (alvo - atual) * 0.18; // suaviza: sensação de filme, não de slide
      if (Math.abs(alvo - atual) < 0.0004) atual = alvo;
      const livre = atual < 0.2;
      const mexendo = molas(dt, livre, agora);
      desenhar(atual);
      atualizarMomentos(atual);
      // Parado e sem ninguém mexendo depois do 1º capítulo, não gasta nada
      if (naTela && ((livre && (corre < 1 || bot.voltas < 2)) || mexendo || atual !== alvo || bot.vis > 0.02 || agora - mouse.quando < 2500)) requestAnimationFrame(passo);
      else rodando = false;
    };
    const acordar = () => {
      if (rodando || !naTela || reduzir) return;
      rodando = true;
      antes = performance.now();
      requestAnimationFrame(passo);
    };

    medir();
    if (reduzir) { atualizarMomentos(0); desenhar(0); }
    else {
      atualizarMomentos(progresso());
      acordar();
      addEventListener("scroll", acordar, { passive: true });
      const tocar = (ev) => { mouse.x = ev.clientX; mouse.y = ev.clientY - palco.getBoundingClientRect().top; mouse.quando = performance.now(); bot.voltas = 0; acordar(); };
      palco.addEventListener("pointerdown", (ev) => {
        tocar(ev);
        const r = noRasgo(mouse.x, mouse.y);
        if (!r.perto || ev.button || ev.target.closest("a")) return;
        if (ev.pointerType === "mouse") ev.preventDefault(); // não seleciona o texto enquanto puxa
        arrasto = { lado: r.lado, u: r.u, de: r.d, q: 0 };
        palco.setPointerCapture(ev.pointerId);
        palco.style.cursor = "grabbing";
      });
      palco.addEventListener("pointermove", (ev) => {
        tocar(ev);
        const r = noRasgo(mouse.x, mouse.y);
        if (arrasto) arrasto.q = limita((r.d - arrasto.de) * (arrasto.lado ? 1 : -1), -14, lados[arrasto.lado].limite);
        else palco.style.cursor = r.perto ? "grab" : "";
      });
      const soltar = (ev) => { arrasto = null; palco.style.cursor = ""; if (ev.pointerType !== "mouse") mouse.quando = -1e9; };
      for (const ev of ["pointerup", "pointercancel"]) palco.addEventListener(ev, soltar);
    }
    addEventListener("resize", porQuadro(() => { medir(); desenhar(atual); acordar(); }));
    addEventListener("load", medir, { once: true });
    new IntersectionObserver(([e]) => { naTela = e.isIntersecting; acordar(); }).observe(cine);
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
    whats && whats.classList.toggle("visivel", scrollY > (cine && innerWidth <= 860 ? cine.offsetHeight - innerHeight * 1.5 : innerHeight * 0.6) && !formNaTela); // no celular, só depois dos textos da abertura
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
    while (lista.scrollWidth < innerWidth * 1.2 && voltas++ < 6) {
      originais.forEach((li) => { const c = li.cloneNode(true); c.setAttribute("aria-hidden", "true"); lista.appendChild(c); });
    }
    const copia = lista.cloneNode(true);
    copia.setAttribute("aria-hidden", "true");
    trilho.appendChild(copia);
    new IntersectionObserver(([e]) => trilho.parentElement.classList.toggle("fora", !e.isIntersecting)).observe(trilho.parentElement);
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
