// POST /api/admin/rodada — { desligar?: id } encerra a rodada atual e começa a próxima (exige senha).
import { json, exigirAdmin, lerCorpo, rodadaAtual } from "../../../servidor/util.js";

export async function onRequestPost({ request, env }) {
  const negado = await exigirAdmin(request, env);
  if (negado) return negado;
  const db = env.DB;
  const { desligar } = await lerCorpo(request);
  const passos = [db.prepare("UPDATE config SET valor = CAST(CAST(valor AS INTEGER) + 1 AS TEXT) WHERE chave = 'rodada'")];
  if (typeof desligar === "string") passos.push(db.prepare("UPDATE pessoas SET ativo = 0 WHERE id = ?").bind(desligar));
  await db.batch(passos);
  return json({ ok: true, rodada: await rodadaAtual(db) });
}
