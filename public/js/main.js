// Página principal: cena interativa, zoom na pessoa e votação.
(function () {
  const CFG = window.MILAGRES;
  const W = CFG.largura, H = CFG.altura;
  const $ = (s) => document.querySelector(s);

  const palco = $("#palco"), cena = $("#cena"), fundo = $("#fundo");
  const contPessoas = $("#pessoas"), dica = $("#dica");
  const popup = $("#popup"), popupConteudo = popup.querySelector(".popup-conteudo");

  document.documentElement.style.setProperty("--proporcao", W / H);

  // Tamanho do palco: no computador a cena preenche a tela inteira (corta
  // no máximo ~7% das bordas); no celular em pé ela aparece inteira.
  function ajustarPalco() {
    const vw = window.innerWidth, vh = window.innerHeight, P = W / H;
    let w, h;
    if (vw < 760 && vh > vw) { w = Math.min(vw, vh * P); h = w / P; }
    else if (vw / vh >= P) { w = Math.min(vw, vh * 1.15 * P); h = w / P; }
    else { h = Math.min(vh, vw * 1.15 / P); w = h * P; }
    palco.style.width = w + "px";
    palco.style.height = h + "px";
    palco.style.left = (vw - w) / 2 + "px";
    // sobrando altura, corta mais do teto que do chão (onde estão os pés)
    palco.style.top = (h > vh ? (vh - h) * 0.8 : (vh - h) / 2) + "px";
    palco.style.transform = "none";
  }
  ajustarPalco();

  let estado = { rodada: 1, pessoas: [], meuVoto: null };
  let focada = null, enviando = false;

  // ------------------------------------------------------------------
  // Montagem das camadas
  // Cada pessoa e cada presente é um PNG/WebP recortado, posicionado pela
  // sua caixa [x, y, largura, altura] na imagem de W x H.
  // ------------------------------------------------------------------
  const pct = (v, total) => (v / total * 100) + "%";

  function criarCamada(src, caixa, classe, z) {
    const el = document.createElement("div");
    el.className = classe;
    el.style.left = pct(caixa[0], W); el.style.top = pct(caixa[1], H);
    el.style.width = pct(caixa[2], W); el.style.height = pct(caixa[3], H);
    el.style.zIndex = z;
    const img = document.createElement("img");
    img.alt = ""; img.draggable = false; img.decoding = "async";
    img.src = src;
    el.appendChild(img);
    contPessoas.appendChild(el);
    return { el, img, caixa, mascara: null };
  }

  const ordemP = CFG.ordemPessoas || CFG.pessoas.map(p => p.id);
  const ordemG = CFG.ordemPresentes || CFG.pessoas.map(p => p.id);

  const pessoas = CFG.pessoas.map((p) => {
    const corpo = criarCamada(p.imagem, p.caixa, "pessoa", 20 + ordemP.indexOf(p.id));
    const presente = criarCamada(p.presente.imagem, p.presente.caixa, "pessoa presente", 2 + ordemG.indexOf(p.id));

    // botão invisível para quem navega pelo teclado / leitor de tela
    const b = document.createElement("button");
    b.type = "button"; b.className = "so-leitor";
    b.textContent = "Presente de " + p.nome;
    contPessoas.appendChild(b);

    const [x, y, w, h] = p.caixa;
    const item = { cfg: p, corpo, presente, botao: b, caixa: { x0: x, y0: y, x1: x + w, y1: y + h } };
    // o zoom enquadra a pessoa junto com o seu presente (se não estiverem longe demais)
    const [gx, gy, gw, gh] = p.presente.caixa;
    const uni = { x0: Math.min(x, gx), y0: Math.min(y, gy), x1: Math.max(x + w, gx + gw), y1: Math.max(y + h, gy + gh) };
    if ((uni.x1 - uni.x0) * (uni.y1 - uni.y0) <= 4 * w * h) item.caixa = uni;
    b.addEventListener("click", () => tentarFocar(item));
    return item;
  });

  function marcar(it, classe, ligar) {
    it.corpo.el.classList.toggle(classe, ligar);
    it.presente.el.classList.toggle(classe, ligar);
  }

  fundo.src = CFG.fundo;
  document.getElementById("fundo-borrado").style.backgroundImage = "url('" + CFG.fundoMini + "')";

  // Lê a transparência de cada camada para saber exatamente onde a pessoa está
  const RES = 0.5; // resolução da máscara em relação às coordenadas W x H
  function prepararMascara(c) {
    const fazer = () => {
      const mw = Math.max(1, Math.round(c.caixa[2] * RES)), mh = Math.max(1, Math.round(c.caixa[3] * RES));
      const cv = document.createElement("canvas"); cv.width = mw; cv.height = mh;
      const ctx = cv.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(c.img, 0, 0, mw, mh);
      let d;
      try { d = ctx.getImageData(0, 0, mw, mh).data; }
      catch (e) {
        // aberto direto do disco (file://): o navegador bloqueia a leitura;
        // usa o retângulo da camada como área de clique
        c.mascara = "caixa";
        return;
      }
      const m = new Uint8Array(mw * mh);
      for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 60 ? 1 : 0;
      c.mascara = { m, mw, mh };
    };
    if (c.img.complete && c.img.naturalWidth) fazer(); else c.img.addEventListener("load", fazer, { once: true });
  }
  pessoas.forEach(it => { prepararMascara(it.corpo); prepararMascara(it.presente); });

  function acerta(c, x, y) {
    if (!c.mascara) return false;
    const [cx, cy, cw, ch] = c.caixa;
    if (x < cx || y < cy || x >= cx + cw || y >= cy + ch) return false;
    if (c.mascara === "caixa") return true;
    const { m, mw, mh } = c.mascara;
    const mx = Math.min(mw - 1, Math.floor((x - cx) / cw * mw));
    const my = Math.min(mh - 1, Math.floor((y - cy) / ch * mh));
    return m[my * mw + mx] === 1;
  }

  // Pessoas primeiro (da frente para trás), depois os presentes
  const porPessoa = [...pessoas].sort((a, b) => ordemP.indexOf(b.cfg.id) - ordemP.indexOf(a.cfg.id));
  const porPresente = [...pessoas].sort((a, b) => ordemG.indexOf(b.cfg.id) - ordemG.indexOf(a.cfg.id));

  function pessoaEm(clientX, clientY) {
    const r = cena.getBoundingClientRect();
    const x = (clientX - r.left) / r.width * W;
    const y = (clientY - r.top) / r.height * H;
    if (x < 0 || y < 0 || x > W || y > H) return null;
    for (const it of porPessoa) if (acerta(it.corpo, x, y)) return it;
    for (const it of porPresente) if (acerta(it.presente, x, y)) return it;
    return null;
  }

  // ------------------------------------------------------------------
  // Estado vindo do servidor
  // ------------------------------------------------------------------
  function ativo(id) {
    const p = estado.pessoas.find(x => x.id === id);
    return !p || p.ativo;
  }
  function nomeDe(id) {
    const p = CFG.pessoas.find(x => x.id === id);
    return p ? p.nome : id;
  }

  function aplicarEstado() {
    pessoas.forEach((it) => {
      const on = ativo(it.cfg.id);
      marcar(it, "aberto", !on);
      it.botao.disabled = !on;
      it.botao.textContent = "Presente de " + it.cfg.nome + (on ? "" : " (já aberto)");
    });
  }

  async function atualizar() {
    try {
      estado = await API.estado();
      aplicarEstado();
    } catch (e) { console.error(e); }
  }

  // ------------------------------------------------------------------
  // Passar o mouse: brilho
  // ------------------------------------------------------------------
  let sobre = null;
  palco.addEventListener("pointermove", (ev) => {
    if (focada || ev.pointerType === "touch") return;
    const it = pessoaEm(ev.clientX, ev.clientY);
    if (it !== sobre) {
      if (sobre) marcar(sobre, "brilho", false);
      sobre = it;
      if (it && ativo(it.cfg.id)) marcar(it, "brilho", true);
    }
    if (it) {
      const on = ativo(it.cfg.id);
      palco.style.cursor = on ? "pointer" : "not-allowed";
      dica.textContent = on ? it.cfg.nome : it.cfg.nome + " · presente já aberto";
      dica.style.transform = "translate(" + (ev.clientX + 16) + "px," + (ev.clientY + 18) + "px)";
      dica.classList.add("visivel");
    } else {
      palco.style.cursor = "";
      dica.classList.remove("visivel");
    }
  });
  palco.addEventListener("pointerleave", () => {
    if (sobre) marcar(sobre, "brilho", false);
    sobre = null; dica.classList.remove("visivel"); palco.style.cursor = "";
  });

  palco.addEventListener("click", (ev) => {
    if (focada) { desfocar(); return; }
    const it = pessoaEm(ev.clientX, ev.clientY);
    if (it) tentarFocar(it);
  });

  function tentarFocar(it) {
    if (!ativo(it.cfg.id)) {
      mostrarDicaToque(it.cfg.nome + " · presente já aberto");
      return;
    }
    focar(it);
  }

  function mostrarDicaToque(txt) {
    dica.textContent = txt;
    dica.style.transform = "translate(-50%, 0)";
    dica.classList.add("visivel", "central");
    clearTimeout(mostrarDicaToque.t);
    mostrarDicaToque.t = setTimeout(() => dica.classList.remove("visivel", "central"), 1800);
  }

  // ------------------------------------------------------------------
  // Zoom + desfoque
  // ------------------------------------------------------------------
  function geometriaFoco(it) {
    const r = palco.getBoundingClientRect();
    const Vw = window.innerWidth, Vh = window.innerHeight;
    const Sw = r.width, Sh = r.height;
    const k = Sw / W; // pixels da imagem -> pixels da tela
    const c = it.caixa;
    const bw = (c.x1 - c.x0) * k, bh = (c.y1 - c.y0) * k;
    const cx = (c.x0 + c.x1) / 2 * k, cy = (c.y0 + c.y1) / 2 * k;
    const estreito = Vw < 760;

    // no celular em pé o zoom pode passar da faixa da imagem e ocupar a tela
    let s = estreito ? Math.min(0.42 * Vh / bh, 0.8 * Vw / bw) : Math.min(0.78 * Vh / bh, 0.42 * Vw / bw);
    s = Math.max(1.25, Math.min(s, estreito ? 5 : 2.6));

    const lado = r.left + cx < Vw / 2 ? "direita" : "esquerda"; // onde fica o pop-up
    const alvoX = estreito ? Vw / 2 : (lado === "direita" ? Vw * 0.3 : Vw * 0.7);
    const alvoY = estreito ? Vh * 0.3 : Vh / 2;

    // posição em coordenadas do palco; a cena ampliada nunca deixa buraco na tela
    let tx = alvoX - r.left - s * cx, ty = alvoY - r.top - s * cy;
    const visX0 = Math.max(0, r.left), visX1 = Math.min(Vw, r.right);
    const visY0 = Math.max(0, r.top), visY1 = Math.min(Vh, r.bottom);
    tx = Math.min(visX0 - r.left, Math.max(visX1 - r.left - s * Sw, tx));
    if (!estreito) ty = Math.min(visY0 - r.top, Math.max(visY1 - r.top - s * Sh, ty));

    return { s, tx, ty, lado, estreito, tela: {
      x0: r.left + tx + s * c.x0 * k, x1: r.left + tx + s * c.x1 * k,
      y0: r.top + ty + s * c.y0 * k, y1: r.top + ty + s * c.y1 * k,
    } };
  }

  function focar(it) {
    focada = it;
    if (sobre) { marcar(sobre, "brilho", false); sobre = null; }
    dica.classList.remove("visivel");
    palco.style.cursor = "zoom-out";
    const g = geometriaFoco(it);
    cena.style.transform = "translate(" + g.tx + "px," + g.ty + "px) scale(" + g.s + ")";
    cena.classList.add("foco");
    palco.classList.toggle("livre", g.estreito);
    marcar(it, "selecionada", true);
    document.body.classList.add("com-foco");
    setTimeout(() => { if (focada === it) abrirPopup(it, g); }, 650);
  }

  function desfocar() {
    if (!focada) return;
    marcar(focada, "selecionada", false);
    focada = null;
    cena.style.transform = "";
    cena.classList.remove("foco");
    setTimeout(() => { if (!focada) palco.classList.remove("livre"); }, 750);
    document.body.classList.remove("com-foco");
    palco.style.cursor = "";
    fecharPopup();
  }

  // ------------------------------------------------------------------
  // Pop-up de votação
  // ------------------------------------------------------------------
  function posicionarPopup(g) {
    popup.classList.toggle("folha", g.estreito);
    if (g.estreito) { popup.style.left = popup.style.top = ""; return; }
    const pw = popup.offsetWidth, ph = popup.offsetHeight;
    let x = g.lado === "direita" ? g.tela.x1 + 28 : g.tela.x0 - pw - 28;
    let y = (g.tela.y0 + g.tela.y1) / 2 - ph / 2;
    x = Math.max(12, Math.min(window.innerWidth - pw - 12, x));
    y = Math.max(12, Math.min(window.innerHeight - ph - 12, y));
    popup.style.left = x + "px"; popup.style.top = y + "px";
  }

  function figuraPresente(it) {
    const mini = it.cfg.presente.mini;
    return mini
      ? '<img class="presente-img" src="' + mini + '" alt="Presente embrulhado de ' + it.cfg.nome + '">'
      : '<div class="presente-emoji" aria-hidden="true">🎁</div>';
  }

  function conteudoPopup(it) {
    const nome = it.cfg.nome;
    const voto = estado.meuVoto;
    if (voto) {
      const msg = voto === it.cfg.id
        ? "Seu voto nesta rodada já é para o presente de <strong>" + nome + "</strong>."
        : "Você já votou nesta rodada, no presente de <strong>" + nomeDe(voto) + "</strong>. Volte na próxima rodada!";
      return '<h2 id="popup-titulo">O presente de ' + nome + '</h2><p>' + msg + '</p>' +
        '<div class="popup-acoes"><button type="button" class="botao secundario" data-acao="voltar">Voltar</button></div>';
    }
    return figuraPresente(it) +
      '<h2 id="popup-titulo">O presente de ' + nome + '</h2>' +
      '<p>Quer votar para que este seja o próximo presente aberto? O que tem dentro é surpresa.</p>' +
      '<div class="popup-acoes">' +
      '<button type="button" class="botao" data-acao="votar">Votar neste presente</button>' +
      '<button type="button" class="botao secundario" data-acao="voltar">Voltar</button></div>' +
      (API.modoLocal ? '<p class="aviso">Modo de teste: o voto fica só neste navegador.</p>' : "");
  }

  function abrirPopup(it, g) {
    popupConteudo.innerHTML = conteudoPopup(it);
    popup.hidden = false;
    posicionarPopup(g);
    requestAnimationFrame(() => popup.classList.add("aberto"));
    const b = popup.querySelector("[data-acao=votar]") || popup.querySelector("[data-acao=voltar]");
    if (b) b.focus({ preventScroll: true });
  }

  function fecharPopup() {
    popup.classList.remove("aberto");
    setTimeout(() => { if (!popup.classList.contains("aberto")) popup.hidden = true; }, 250);
  }

  popup.addEventListener("click", async (ev) => {
    ev.stopPropagation();
    const alvo = ev.target.closest("[data-acao], .popup-fechar");
    if (!alvo) return;
    if (alvo.classList.contains("popup-fechar") || alvo.dataset.acao === "voltar") { desfocar(); return; }
    if (alvo.dataset.acao === "votar" && focada && !enviando) votar(focada, alvo);
  });

  async function votar(it, botao) {
    enviando = true;
    botao.disabled = true; botao.textContent = "Enviando…";
    try {
      const r = await API.votar(estado.rodada, it.cfg.id);
      estado.meuVoto = it.cfg.id;
      if (r && r.rodada) estado.rodada = r.rodada;
      popupConteudo.innerHTML =
        '<div class="festa">' + figuraPresente(it) + '</div>' +
        '<h2 id="popup-titulo">Voto registrado!</h2>' +
        '<p>Você votou no presente de <strong>' + it.cfg.nome + '</strong>. Na próxima rodada você pode votar de novo.</p>' +
        '<div class="popup-acoes"><button type="button" class="botao" data-acao="voltar">Fechar</button></div>';
    } catch (e) {
      let msg = "Não foi possível registrar o voto agora. Tente de novo em instantes.";
      if (e.status === 409) {
        estado.meuVoto = (e.dados && e.dados.meuVoto) || estado.meuVoto;
        msg = "Você já votou nesta rodada" + (estado.meuVoto ? ", no presente de <strong>" + nomeDe(estado.meuVoto) + "</strong>" : "") + ".";
      } else if (e.status === 403) {
        msg = "Este presente já foi aberto!";
        atualizar();
      }
      popupConteudo.innerHTML = '<h2 id="popup-titulo">Ops</h2><p>' + msg + '</p>' +
        '<div class="popup-acoes"><button type="button" class="botao secundario" data-acao="voltar">Voltar</button></div>';
    } finally {
      enviando = false;
      if (focada) posicionarPopup(geometriaFoco(focada));
    }
  }

  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") desfocar(); });
  window.addEventListener("resize", () => {
    ajustarPalco();
    if (!focada) return;
    const g = geometriaFoco(focada);
    cena.style.transform = "translate(" + g.tx + "px," + g.ty + "px) scale(" + g.s + ")";
    if (!popup.hidden) posicionarPopup(g);
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !focada) atualizar(); });

  // ------------------------------------------------------------------
  // Entrada e som
  // ------------------------------------------------------------------
  const botaoSom = $("#botao-som");
  const botaoEntrar = $("#botao-entrar");
  const imagens = [fundo, ...pessoas.flatMap(it => [it.corpo.img, it.presente.img])];
  let prontas = 0;
  const liberar = () => { botaoEntrar.disabled = false; botaoEntrar.textContent = "Entrar ❄"; };
  imagens.forEach(img => {
    const ok = () => { if (++prontas === imagens.length) liberar(); };
    if (img.complete && img.naturalWidth) ok(); else { img.addEventListener("load", ok, { once: true }); img.addEventListener("error", ok, { once: true }); }
  });
  setTimeout(liberar, 8000); // não prende ninguém se a internet estiver lenta
  $("#botao-entrar").addEventListener("click", () => {
    Som.iniciar();
    $("#entrada").classList.add("saindo");
    setTimeout(() => $("#entrada").remove(), 900);
    botaoSom.hidden = false;
  });
  botaoSom.addEventListener("click", () => {
    const ligado = Som.alternar();
    botaoSom.textContent = ligado ? "🔊" : "🔇";
    botaoSom.setAttribute("aria-label", ligado ? "Desligar som" : "Ligar som");
  });

  atualizar();
})();
