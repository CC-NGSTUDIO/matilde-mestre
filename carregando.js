/* Abertura da marca (NG STUDIO), no jeito dos protótipos do _marsdesigner:
   cena da marca → logo assenta → logo voa até o topo → uma linha corta o menu e os itens aparecem.
   A % no rodapé é real (1ª passada dos quadros do vídeo + load). A cena e as cores vêm do aplicar.py.
   Dados em #carregando: data-quadros, data-quadros-m, data-total, data-total-m, data-bp,
   data-alvo (logo do topo), data-menu (itens do menu), data-min (duração da cena em ms). */
(() => {
  const html = document.documentElement;
  html.classList.add("cg-on");
  const MAX = 6000, t0 = performance.now();
  const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EASE = "cubic-bezier(.16,1,.3,1)";

  const iniciar = () => {
    const tela = document.getElementById("carregando");
    if (!tela) return html.classList.remove("cg-on");
    const d = tela.dataset, logo = tela.querySelector(".cg-logo");
    const barra = tela.querySelector(".cg-barra i"), num = tela.querySelector(".cg-num");
    const MIN = reduzir ? 700 : +d.min || 2200;

    // 1ª passada do vídeo (1 quadro a cada 8): a mesma que o site baixa primeiro, então vem do cache
    const urls = [];
    if (d.quadros) {
      const cel = matchMedia(`(max-width: ${d.bp || 760}px)`).matches;
      const padrao = cel && d.quadrosM ? d.quadrosM : d.quadros;
      const total = +((cel && d.totalM) || d.total);
      for (let i = 0; i < total; i += 8) urls.push(padrao.replace("{n}", String(i + 1).padStart(4, "0")));
    }
    let feitos = 0, carregou = document.readyState === "complete", mostrado = 0;
    for (const u of urls) { const im = new Image(); im.onload = im.onerror = () => feitos++; im.src = u; }
    if (!carregou) addEventListener("load", () => (carregou = true), { once: true });

    // a linha que atravessa o menu (reel da Fiat) e os itens entrando um a um
    const desenharMenu = () => {
      const itens = d.menu ? [...document.querySelectorAll(d.menu)].filter((e) => e.getBoundingClientRect().width) : [];
      if (!itens.length) return;
      itens.forEach((e, i) => e.animate(
        [{ opacity: 0, transform: "translateY(10px)", filter: "blur(4px)" }, { opacity: 1, transform: "none", filter: "none" }],
        { duration: 520, delay: 380 + i * 70, easing: EASE, fill: "backwards" }));
      const r0 = itens[0].getBoundingClientRect(), rn = itens[itens.length - 1].getBoundingClientRect();
      const linha = document.createElement("i"); // corre logo abaixo dos itens, sem riscar o texto
      linha.className = "cg-linha";
      Object.assign(linha.style, { left: `${r0.left}px`, top: `${(r0.top + r0.bottom) / 2 + 12}px`, width: `${rn.right - r0.left}px` });
      document.body.appendChild(linha);
      linha.animate([{ transform: "scaleX(0)", opacity: 1 }, { transform: "scaleX(1)", opacity: 1, offset: 0.55 }, { transform: "scaleX(1)", opacity: 0 }],
        { duration: 1500, delay: 300, easing: "cubic-bezier(.65,0,.35,1)", fill: "backwards" }).onfinish = () => linha.remove();
    };

    const sair = () => {
      const alvo = d.alvo && document.querySelector(d.alvo);
      const b = alvo && alvo.getBoundingClientRect(), a = logo.getBoundingClientRect();
      const noTopo = b && b.width && b.bottom > 0;
      if (noTopo && !reduzir) {
        logo.style.animation = "none"; logo.getBoundingClientRect(); // a animação de entrada prende o transform
        const s = Math.min(b.width / a.width, b.height / a.height);
        logo.style.transform = `translate(${b.left + b.width / 2 - (a.left + a.width / 2)}px, ${b.top + b.height / 2 - (a.top + a.height / 2)}px) scale(${s})`;
      }
      tela.classList.add("fora");
      if (!reduzir) desenharMenu();
      setTimeout(() => { tela.remove(); html.classList.remove("cg-on"); }, reduzir ? 450 : 1050);
    };

    const passo = () => {
      const agora = performance.now() - t0;
      const real = ((feitos + carregou) / (urls.length + 1)) * 100;
      const meta = (feitos >= urls.length && carregou) || agora > MAX ? 100 : Math.min(real, 99);
      mostrado = Math.min(meta, mostrado + Math.max(0.5, (meta - mostrado) * 0.08));
      barra.style.transform = `scaleX(${mostrado / 100})`;
      num.textContent = `${Math.floor(mostrado)}%`;
      if (mostrado >= 100 && agora > MIN) setTimeout(sair, 120);
      else requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar, { once: true });
  else iniciar();
})();
