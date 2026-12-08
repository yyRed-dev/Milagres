// Comunicação com o servidor (Cloudflare Pages Functions).
// Se o servidor não estiver disponível (ex.: abrindo o arquivo direto no
// computador), o site entra em "modo local": tudo funciona, mas os votos
// ficam só neste navegador e não são contados de verdade.
(function () {
  const CHAVE_ELEITOR = "milagres_eleitor";

  function idEleitor() {
    let id = null;
    try { id = localStorage.getItem(CHAVE_ELEITOR); } catch (e) {}
    if (!id) {
      id = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
      try { localStorage.setItem(CHAVE_ELEITOR, id); } catch (e) {}
    }
    document.cookie = CHAVE_ELEITOR + "=" + id + "; max-age=31536000; path=/; SameSite=Lax";
    return id;
  }

  function chaveVoto(rodada) { return "milagres_voto_rodada_" + rodada; }

  function votoLocal(rodada) {
    try { return localStorage.getItem(chaveVoto(rodada)); } catch (e) { return null; }
  }
  function salvarVotoLocal(rodada, pessoa) {
    try { localStorage.setItem(chaveVoto(rodada), pessoa); } catch (e) {}
    document.cookie = chaveVoto(rodada) + "=" + pessoa + "; max-age=31536000; path=/; SameSite=Lax";
  }

  async function pedir(url, opcoes) {
    const r = await fetch(url, Object.assign({ headers: { "Content-Type": "application/json" } }, opcoes));
    let dados = null;
    try { dados = await r.json(); } catch (e) {}
    if (!r.ok) {
      const erro = new Error((dados && dados.erro) || "Erro " + r.status);
      erro.status = r.status;
      erro.dados = dados;
      throw erro;
    }
    return dados;
  }

  window.API = {
    modoLocal: false,
    idEleitor,
    votoLocal,

    async estado() {
      try {
        const dados = await pedir("api/estado?eleitor=" + encodeURIComponent(idEleitor()));
        if (dados.meuVoto) salvarVotoLocal(dados.rodada, dados.meuVoto);
        return dados;
      } catch (e) {
        if (e.status) throw e;
        this.modoLocal = true;
        console.warn("[Milagres] Servidor indisponível — modo local (votos não são contados).");
        const pessoas = window.MILAGRES.pessoas.map(p => ({ id: p.id, ativo: true }));
        return { rodada: 1, pessoas, meuVoto: votoLocal(1) };
      }
    },

    async votar(rodada, pessoa) {
      if (this.modoLocal) {
        salvarVotoLocal(rodada, pessoa);
        return { ok: true, rodada, pessoa };
      }
      try {
        const r = await pedir("api/votar", {
          method: "POST",
          body: JSON.stringify({ pessoa, eleitor: idEleitor() }),
        });
        salvarVotoLocal(r.rodada, pessoa);
        return r;
      } catch (e) {
        if (e.status === 409 && e.dados && e.dados.meuVoto) salvarVotoLocal(e.dados.rodada, e.dados.meuVoto);
        throw e;
      }
    },

    // ---- área restrita ----
    async admin(acao, senha, corpo) {
      return pedir("api/admin/" + acao, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + senha },
        body: JSON.stringify(corpo || {}),
      });
    },
  };
})();
