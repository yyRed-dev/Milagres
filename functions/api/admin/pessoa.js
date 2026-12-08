// POST /api/admin/pessoa — { id, ativo } liga/desliga uma pessoa (exige senha).
import { json, exigirAdmin, lerCorpo } from "../../../servidor/util.js";

export async function onRequestPost({ request, env }) {
  const negado = await exigirAdmin(request, env);
  if (negado) return negado;
  const { id, ativo } = await lerCorpo(request);
  if (typeof id !== "string" || typeof ativo !== "boolean") return json({ erro: "Pedido inválido." }, 400);
  const r = await env.DB.prepare("UPDATE pessoas SET ativo = ? WHERE id = ?").bind(ativo ? 1 : 0, id).run();
  if (!r.meta.changes) return json({ erro: "Pessoa desconhecida." }, 404);
  return json({ ok: true, id, ativo });
}
