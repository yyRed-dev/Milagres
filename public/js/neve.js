// Nevasca do lado de fora: a neve só aparece nos vidros das janelas
// (máscara em imgs/janelas.png). O canvas fica dentro da cena, então
// acompanha o zoom e o desfoque junto com o fundo.
(function () {
  const canvas = document.getElementById("neve");
  if (!canvas) return;
  const c = canvas.getContext("2d");
  const mascara = new Image();
  mascara.src = "imgs/janelas.png";
  const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // regiões das janelas (frações da imagem): [x0, y0, x1, y1]
  const REGIOES = [
    [0.00, 0.03, 0.145, 0.53],
    [0.825, 0.03, 1.00, 0.53],
    [0.32, 0.06, 0.39, 0.19],
    [0.555, 0.06, 0.625, 0.19],
  ];
  let L = 0, A = 0, flocos = [], t = 0;

  function novo(reg, inicio) {
    const [x0, y0, x1, y1] = reg;
    const prof = Math.random();
    return {
      reg,
      x: x0 - 0.02 + Math.random() * (x1 - x0 + 0.02),
      y: inicio ? y0 + Math.random() * (y1 - y0) : y0 - 0.02,
      r: 0.7 + prof * 2.8,
      vy: 0.0007 + prof * 0.0016,
      fase: Math.random() * Math.PI * 2,
      alfa: 0.55 + prof * 0.45,
    };
  }

  function redimensionar() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    L = canvas.clientWidth; A = canvas.clientHeight;
    if (!L || !A) return;
    canvas.width = Math.round(L * dpr); canvas.height = Math.round(A * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    flocos = [];
    const dens = reduzir ? 0.35 : 1;
    for (const reg of REGIOES) {
      const area = (reg[2] - reg[0]) * L * (reg[3] - reg[1]) * A;
      const n = Math.round(area / 320 * dens);
      for (let i = 0; i < n; i++) flocos.push(novo(reg, true));
    }
  }

  function quadro() {
    t += 0.01;
    const vento = 0.0007 + Math.sin(t * 0.7) * 0.0005 + Math.sin(t * 2.3) * 0.00025;
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, L, A);
    for (const f of flocos) {
      f.y += f.vy;
      f.x += vento * (0.4 + f.r / 2.2) + Math.sin(f.fase + t * 3) * 0.0002;
      const [x0, y0, x1, y1] = f.reg;
      if (f.y > y1 + 0.02) { Object.assign(f, novo(f.reg, false)); }
      else if (f.x > x1 + 0.02) {            // saiu pela lateral: volta pelo outro lado
        f.x = x0 - 0.015; f.y = y0 + Math.random() * (y1 - y0);
      }
    }
    // contorno sutil para a neve aparecer contra o vidro iluminado
    c.fillStyle = "rgba(140, 90, 30, 0.35)";
    for (const f of flocos) { c.beginPath(); c.arc(f.x * L, f.y * A, f.r + 0.7, 0, 6.283); c.fill(); }
    c.fillStyle = "#fff";
    for (const f of flocos) {
      c.globalAlpha = f.alfa;
      c.beginPath(); c.arc(f.x * L, f.y * A, f.r, 0, 6.283); c.fill();
    }
    c.globalAlpha = 1;
    if (mascara.complete && mascara.naturalWidth) {
      c.globalCompositeOperation = "destination-in";
      c.drawImage(mascara, 0, 0, L, A);
    }
    requestAnimationFrame(quadro);
  }

  if (window.ResizeObserver) new ResizeObserver(redimensionar).observe(canvas);
  else window.addEventListener("resize", redimensionar);
  redimensionar();
  requestAnimationFrame(quadro);
})();
