// POST /api/admin/resultados — contagem da rodada atual + histórico (exige senha).
import { json, rodadaAtual, listarPessoas, exigirAdmin } from "../../../servidor/util.js";

export async function onRequestPost({ request, env }) {
  const negado = await exigirAdmin(request, env);
  if (negado) return negado;
  const db = env.DB;
  const rodada = await rodadaAtual(db);
  const pessoas = await listarPessoas(db);
  const { results } = await db.prepare("SELECT rodada, pessoa, COUNT(*) AS n FROM votos GROUP BY rodada, pessoa").all();

  const porRodada = {};
  for (const r of results) (porRodada[r.rodada] ||= {})[r.pessoa] = r.n;

  const historico = Object.keys(porRodada).map(Number).filter(r => r < rodada).sort((a, b) => b - a)
    .map(r => ({ rodada: r, contagem: porRodada[r] }));

  return json({ rodada, pessoas, contagem: porRodada[rodada] || {}, historico });
}
