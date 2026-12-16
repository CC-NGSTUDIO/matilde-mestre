/* Tela de carregamento (NG STUDIO): a logo entra girando, a barra e a % mostram o download real
   dos quadros do vídeo, e no fim a logo voa até o lugar dela no topo enquanto o fundo some.
   Configuração no elemento #carregando: data-quadros, data-quadros-m, data-total, data-total-m,
   data-bp (largura do celular), data-alvo (seletor da logo do topo). */
(() => {
  const html = document.documentElement;
  html.classList.add("cg-on");
  const MIN = 1500, MAX = 6000, t0 = performance.now();
  const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const iniciar = () => {
    const tela = document.getElementById("carregando");
    if (!tela) return html.classList.remove("cg-on");
    const d = tela.dataset, logo = tela.querySelector(".cg-logo");
    const barra = tela.querySelector(".cg-barra i"), num = tela.querySelector(".cg-num");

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

    const sair = () => {
      const alvo = d.alvo && document.querySelector(d.alvo);
      const b = alvo && alvo.getBoundingClientRect(), a = logo.getBoundingClientRect();
      if (b && b.width && b.bottom > 0 && !reduzir) {
        logo.style.animation = "none"; logo.getBoundingClientRect(); // a animação de entrada prende o transform
        const s = Math.min(b.width / a.width, b.height / a.height);
        logo.style.transform = `translate(${b.left + b.width / 2 - (a.left + a.width / 2)}px, ${b.top + b.height / 2 - (a.top + a.height / 2)}px) scale(${s})`;
      }
      tela.classList.add("fora");
      setTimeout(() => { tela.remove(); html.classList.remove("cg-on"); }, reduzir ? 450 : 1000);
    };

    const passo = () => {
      const agora = performance.now() - t0;
      const real = ((feitos + carregou) / (urls.length + 1)) * 100;
      const alvo = (feitos >= urls.length && carregou) || agora > MAX ? 100 : Math.min(real, 99);
      mostrado = Math.min(alvo, mostrado + Math.max(0.6, (alvo - mostrado) * 0.09));
      barra.style.transform = `scaleX(${mostrado / 100})`;
      num.textContent = `${Math.floor(mostrado)}%`;
      if (mostrado >= 100 && agora > MIN) setTimeout(sair, 180);
      else requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar, { once: true });
  else iniciar();
})();
