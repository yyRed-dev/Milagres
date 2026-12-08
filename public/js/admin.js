// Página de resultados: a senha é conferida no servidor a cada pedido.
(function () {
  const CFG = window.MILAGRES;
  const $ = (s) => document.querySelector(s);
  const CHAVE = "milagres_admin";
  let senha = null, dados = null, timer = null;

  try { senha = sessionStorage.getItem(CHAVE); } catch (e) {}

  const nomeDe = (id) => (CFG.pessoas.find(p => p.id === id) || { nome: id }).nome;
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function mostrarLogin(msg) {
    clearInterval(timer);
    $("#tela-painel").hidden = true;
    $("#tela-login").hidden = false;
    $("#erro-login").textContent = msg || "";
    $("#senha").focus();
  }

  async function entrar(s) {
    try {
      dados = await API.admin("resultados", s);
      senha = s;
      try { sessionStorage.setItem(CHAVE, s); } catch (e) {}
      $("#tela-login").hidden = true;
      $("#tela-painel").hidden = false;
      desenhar();
      clearInterval(timer);
      timer = setInterval(recarregar, 15000);
    } catch (e) {
      try { sessionStorage.removeItem(CHAVE); } catch (er) {}
      senha = null;
      if (e.status === 401) mostrarLogin("Senha incorreta.");
      else if (e.status === 429) mostrarLogin("Muitas tentativas. Espere alguns minutos.");
      else mostrarLogin("Não foi possível falar com o servidor." + (e.status ? "" : " (O site está rodando na Cloudflare?)"));
    }
  }

  async function recarregar() {
    if (!senha) return;
    try { dados = await API.admin("resultados", senha); desenhar(); }
    catch (e) { if (e.status === 401) mostrarLogin("Sessão expirada. Entre de novo."); }
  }

  function lideres(contagem, ativos) {
    let max = 0, ids = [];
    Object.entries(contagem).forEach(([id, n]) => {
      if (ativos && !ativos.has(id)) return;
      if (n > max) { max = n; ids = [id]; } else if (n === max && n > 0) ids.push(id);
    });
    return { max, ids };
  }

  function desenhar() {
    const cont = dados.contagem || {};
    const total = Object.values(cont).reduce((a, b) => a + b, 0);
    const ativos = new Set(dados.pessoas.filter(p => p.ativo).map(p => p.id));
    const lid = lideres(cont, ativos);

    $("#num-rodada").textContent = dados.rodada;
    $("#num-votos").textContent = total;
    $("#status-painel").textContent = "Atualizado às " + new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) + " · atualiza sozinho a cada 15 s";

    const maior = Math.max(1, ...Object.values(cont));
    $("#lista-pessoas").innerHTML = CFG.pessoas.map(p => {
      const n = cont[p.id] || 0;
      const on = ativos.has(p.id);
      const lider = on && lid.ids.includes(p.id);
      return '<div class="linha-pessoa' + (on ? "" : " desligada") + (lider ? " lider" : "") + '">' +
        '<span class="nome">' + esc(p.nome) + (lider ? " 👑" : "") + '</span>' +
        '<div class="barra"><span style="width:' + (n / maior * 100) + '%"></span></div>' +
        '<span class="votos">' + n + '</span>' +
        '<label class="chave"><input type="checkbox" data-id="' + esc(p.id) + '"' + (on ? " checked" : "") + '>' + (on ? "Ativo" : "Desligado") + '</label>' +
        '</div>';
    }).join("");

    const bVenc = $("#btn-encerrar-vencedor");
    if (lid.ids.length === 1) {
      $("#texto-encerrar").innerHTML = "Mais votado agora: <strong>" + esc(nomeDe(lid.ids[0])) + "</strong> com " + lid.max + " voto(s). Encerrar fecha a rodada " + dados.rodada + " e libera todos para votar de novo.";
      bVenc.disabled = false;
      bVenc.textContent = "Encerrar e desligar " + nomeDe(lid.ids[0]);
    } else if (lid.ids.length > 1) {
      $("#texto-encerrar").innerHTML = "Empate entre <strong>" + lid.ids.map(nomeDe).map(esc).join(", ") + "</strong>. Desligue o escolhido pela chave acima e use “Só começar nova rodada”.";
      bVenc.disabled = true; bVenc.textContent = "Encerrar e desligar o vencedor";
    } else {
      $("#texto-encerrar").textContent = "Ainda não há votos nesta rodada.";
      bVenc.disabled = true; bVenc.textContent = "Encerrar e desligar o vencedor";
    }

    const hist = dados.historico || [];
    $("#historico").innerHTML = hist.length === 0 ? '<p class="vazio">Nenhuma rodada encerrada ainda.</p>' :
      "<table><thead><tr><th>Rodada</th><th>Mais votado</th><th>Votos</th><th>Total</th></tr></thead><tbody>" +
      hist.map(h => {
        const l = lideres(h.contagem);
        const t = Object.values(h.contagem).reduce((a, b) => a + b, 0);
        return "<tr><td>" + h.rodada + "</td><td>" + (l.ids.length ? esc(l.ids.map(nomeDe).join(" / ")) : "—") + "</td><td>" + l.max + "</td><td>" + t + "</td></tr>";
      }).join("") + "</tbody></table>";
  }

  $("#lista-pessoas").addEventListener("change", async (ev) => {
    const cb = ev.target.closest("input[data-id]");
    if (!cb) return;
    cb.disabled = true;
    try { await API.admin("pessoa", senha, { id: cb.dataset.id, ativo: cb.checked }); }
    catch (e) { alertaErro(e); }
    recarregar();
  });

  async function encerrar(desligar) {
    const txt = desligar
      ? "Encerrar a rodada " + dados.rodada + " e desligar " + nomeDe(desligar) + "?"
      : "Encerrar a rodada " + dados.rodada + " sem desligar ninguém?";
    if (!confirm(txt)) return;
    try { await API.admin("rodada", senha, { desligar: desligar || null }); }
    catch (e) { alertaErro(e); }
    recarregar();
  }

  function alertaErro(e) {
    if (e.status === 401) mostrarLogin("Sessão expirada. Entre de novo.");
    else $("#status-painel").textContent = "Erro: " + e.message;
  }

  $("#btn-encerrar-vencedor").addEventListener("click", () => {
    const ativos = new Set(dados.pessoas.filter(p => p.ativo).map(p => p.id));
    const l = lideres(dados.contagem || {}, ativos);
    if (l.ids.length === 1) encerrar(l.ids[0]);
  });
  $("#btn-encerrar").addEventListener("click", () => encerrar(null));
  $("#btn-atualizar").addEventListener("click", recarregar);
  $("#btn-sair").addEventListener("click", () => {
    try { sessionStorage.removeItem(CHAVE); } catch (e) {}
    senha = null; mostrarLogin();
  });
  $("#form-login").addEventListener("submit", (ev) => {
    ev.preventDefault();
    $("#erro-login").textContent = "";
    entrar($("#senha").value);
  });

  if (senha) entrar(senha); else mostrarLogin();
})();
