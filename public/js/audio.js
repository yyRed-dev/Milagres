// Som ambiente: música natalina (caixinha de música tocando "Noite Feliz",
// composição de 1818, domínio público), lareira crepitando e vento de nevasca.
// Tudo é gerado em tempo real pelo navegador — sem arquivos e sem direitos
// autorais. Se quiser usar arquivos próprios, configure em config.js.
(function () {
  let ctx = null, mestre = null, ligado = true;

  function ruido(segundos, tipo) {
    const n = Math.floor(ctx.sampleRate * segundos);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let ultimo = 0;
    for (let i = 0; i < n; i++) {
      const b = Math.random() * 2 - 1;
      if (tipo === "marrom") { ultimo = (ultimo + 0.02 * b) / 1.02; d[i] = ultimo * 3.5; }
      else d[i] = b;
    }
    return buf;
  }

  function fonteLoop(buf) {
    const s = ctx.createBufferSource();
    s.buffer = buf; s.loop = true; s.start();
    return s;
  }

  function arquivo(caminho, volume) {
    const el = new Audio(caminho);
    el.loop = true; el.crossOrigin = "anonymous";
    const g = ctx.createGain(); g.gain.value = volume;
    ctx.createMediaElementSource(el).connect(g).connect(mestre);
    el.play().catch(() => {});
    return el;
  }

  // ---------------- Lareira ----------------
  function lareira() {
    const cfg = window.MILAGRES.audio;
    if (cfg.lareira) return arquivo(cfg.lareira, 0.6);

    const ronco = fonteLoop(ruido(4, "marrom"));
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 400;
    const g = ctx.createGain(); g.gain.value = 0.08;
    ronco.connect(lp).connect(g).connect(mestre);

    const bufEstalo = ruido(0.1);
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1800;
    const gEstalos = ctx.createGain(); gEstalos.gain.value = 0.2;
    hp.connect(gEstalos).connect(mestre);

    function estalo() {
      const t = ctx.currentTime;
      const s = ctx.createBufferSource(); s.buffer = bufEstalo;
      const e = ctx.createGain();
      const forca = Math.random() < 0.15 ? 0.5 : 0.08 + Math.random() * 0.15;
      const dur = 0.008 + Math.random() * 0.03;
      e.gain.setValueAtTime(forca, t);
      e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.playbackRate.value = 0.6 + Math.random() * 0.8;
      s.connect(e).connect(hp);
      s.start(t, Math.random() * 0.05, dur + 0.01);
      const prox = Math.random() < 0.3 ? 30 + Math.random() * 60 : 120 + Math.random() * 600;
      setTimeout(estalo, prox);
    }
    estalo();
  }

  // ---------------- Vento / nevasca ----------------
  function vento() {
    const cfg = window.MILAGRES.audio;
    if (cfg.vento) return arquivo(cfg.vento, 0.4);

    const fonte = fonteLoop(ruido(5));
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 380; bp.Q.value = 0.7;
    // "do lado de fora": paredes e vidro abafam os agudos
    const abafa = ctx.createBiquadFilter(); abafa.type = "lowpass"; abafa.frequency.value = 420; abafa.Q.value = 0.3;
    const g = ctx.createGain(); g.gain.value = 0.04;
    fonte.connect(bp).connect(abafa).connect(g).connect(mestre);

    // rajadas lentas
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoF = ctx.createGain(); lfoF.gain.value = 160;
    lfo.connect(lfoF).connect(bp.frequency);
    const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.045;
    const lfoG = ctx.createGain(); lfoG.gain.value = 0.025;
    lfo2.connect(lfoG).connect(g.gain);
    lfo.start(); lfo2.start();
  }

  // ---------------- Música: caixinha de música ----------------
  // Noite Feliz (Franz Gruber, 1818 — domínio público), em Dó maior, 6/8.
  // [nota, duração em colcheias]
  const MELODIA = [
    ["G4",3],["A4",1],["G4",2],["E4",6],
    ["G4",3],["A4",1],["G4",2],["E4",6],
    ["D5",4],["D5",2],["B4",6],
    ["C5",4],["C5",2],["G4",6],
    ["A4",4],["A4",2],["C5",3],["B4",1],["A4",2],
    ["G4",3],["A4",1],["G4",2],["E4",6],
    ["A4",4],["A4",2],["C5",3],["B4",1],["A4",2],
    ["G4",3],["A4",1],["G4",2],["E4",6],
    ["D5",4],["D5",2],["F5",3],["D5",1],["B4",2],
    ["C5",6],["E5",6],
    ["C5",3],["G4",1],["E4",2],["G4",3],["F4",1],["D4",2],
    ["C4",12],
  ];
  // um acorde (baixo) por compasso de 6 colcheias
  const BAIXO = ["C3","C3","C3","C3","G2","G2","C3","C3","F2","F2","C3","C3","F2","F2","C3","C3","G2","G2","C3","C3","C3","G2","C3","C3"];
  const PAUSA_FINAL = 6;

  function freq(n) {
    const nomes = { C:0, D:2, E:4, F:5, G:7, A:9, B:11 };
    const semitom = nomes[n[0]] + (n.length === 3 && n[1] === "#" ? 1 : 0);
    const oit = parseInt(n[n.length - 1], 10);
    return 440 * Math.pow(2, (semitom + (oit - 4) * 12 - 9) / 12);
  }

  function nota(destino, f, t, vol, dur) {
    [[1, 1], [2.01, 0.35], [4.2, 0.12]].forEach(([mult, amp]) => {
      const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f * mult;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol * amp, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur * (mult > 1 ? 0.5 : 1));
      o.connect(g).connect(destino);
      o.start(t); o.stop(t + dur + 0.05);
    });
  }

  function musica() {
    const cfg = window.MILAGRES.audio;
    if (cfg.musica) return arquivo(cfg.musica, 0.7);

    const saida = ctx.createGain(); saida.gain.value = 0.27;
    // eco suave
    const atraso = ctx.createDelay(); atraso.delayTime.value = 0.33;
    const retorno = ctx.createGain(); retorno.gain.value = 0.28;
    const lpEco = ctx.createBiquadFilter(); lpEco.type = "lowpass"; lpEco.frequency.value = 2500;
    saida.connect(mestre);
    saida.connect(atraso); atraso.connect(lpEco).connect(retorno).connect(atraso);
    retorno.connect(mestre);

    const COLCHEIA = 0.27;
    const totalColcheias = MELODIA.reduce((s, x) => s + x[1], 0) + PAUSA_FINAL;
    let inicio = ctx.currentTime + 0.3;

    function agendarCiclo(t0) {
      let t = t0;
      MELODIA.forEach(([n, d]) => { nota(saida, freq(n), t, 0.22, Math.max(1.2, d * COLCHEIA * 1.6)); t += d * COLCHEIA; });
      BAIXO.forEach((n, i) => {
        const tb = t0 + i * 6 * COLCHEIA;
        nota(saida, freq(n), tb, 0.12, 2.2);
        nota(saida, freq(n) * 1.5, tb + 3 * COLCHEIA, 0.06, 1.5);
      });
    }
    function laco() {
      agendarCiclo(inicio);
      inicio += totalColcheias * COLCHEIA;
      const espera = (inicio - ctx.currentTime - 2) * 1000;
      setTimeout(laco, Math.max(espera, 100));
    }
    laco();
  }

  window.Som = {
    iniciar() {
      if (ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      mestre = ctx.createGain();
      mestre.gain.value = 0;
      mestre.connect(ctx.destination);
      mestre.gain.linearRampToValueAtTime(window.MILAGRES.audio.volume, ctx.currentTime + 3);
      musica(); lareira(); vento();
    },
    alternar() {
      if (!ctx) return ligado;
      ligado = !ligado;
      const alvo = ligado ? window.MILAGRES.audio.volume : 0;
      mestre.gain.cancelScheduledValues(ctx.currentTime);
      mestre.gain.setValueAtTime(mestre.gain.value, ctx.currentTime);
      mestre.gain.linearRampToValueAtTime(alvo, ctx.currentTime + 0.4);
      return ligado;
    },
  };
})();
