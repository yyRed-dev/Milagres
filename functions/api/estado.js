// GET /api/estado — rodada atual, quem está ativo e (se informado) o voto deste navegador.
import { json, rodadaAtual, listarPessoas, eleitorValido } from "../../servidor/util.js";

export async function onRequestGet({ request, env }) {
  const db = env.DB;
  const rodada = await rodadaAtual(db);
  const pessoas = await listarPessoas(db);
  const eleitor = new URL(request.url).searchParams.get("eleitor");
  let meuVoto = null;
  if (eleitorValido(eleitor)) {
    const v = await db.prepare("SELECT pessoa FROM votos WHERE rodada = ? AND eleitor = ?").bind(rodada, eleitor).first();
    if (v) meuVoto = v.pessoa;
  }
  return json({ rodada, pessoas, meuVoto });
}
