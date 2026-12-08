// POST /api/votar — { pessoa, eleitor }
// Um voto por navegador por rodada. Também limita a quantidade de votos vindos
// da mesma conexão (casa/wi-fi) para dificultar abuso sem travar quem divide a rede.
import { json, rodadaAtual, eleitorValido, hashIp, lerCorpo } from "../../servidor/util.js";

const MAX_POR_CONEXAO = 15;

export async function onRequestPost({ request, env }) {
  const db = env.DB;
  const { pessoa, eleitor } = await lerCorpo(request);

  if (!eleitorValido(eleitor) || typeof pessoa !== "string") return json({ erro: "Pedido inválido." }, 400);

  const p = await db.prepare("SELECT ativo FROM pessoas WHERE id = ?").bind(pessoa).first();
  if (!p) return json({ erro: "Pessoa desconhecida." }, 400);
  if (!p.ativo) return json({ erro: "Este presente já foi aberto." }, 403);

  const rodada = await rodadaAtual(db);

  const existente = await db.prepare("SELECT pessoa FROM votos WHERE rodada = ? AND eleitor = ?").bind(rodada, eleitor).first();
  if (existente) return json({ erro: "Você já votou nesta rodada.", rodada, meuVoto: existente.pessoa }, 409);

  const ip = await hashIp(request, "voto");
  const { n } = await db.prepare("SELECT COUNT(*) AS n FROM votos WHERE rodada = ? AND ip_hash = ?").bind(rodada, ip).first();
  if (n >= MAX_POR_CONEXAO) return json({ erro: "Limite de votos desta conexão atingido." }, 429);

  try {
    await db.prepare("INSERT INTO votos (rodada, pessoa, eleitor, ip_hash) VALUES (?, ?, ?, ?)").bind(rodada, pessoa, eleitor, ip).run();
  } catch (e) {
    if (String(e).includes("UNIQUE")) return json({ erro: "Você já votou nesta rodada.", rodada }, 409);
    throw e;
  }
  return json({ ok: true, rodada, pessoa });
}
