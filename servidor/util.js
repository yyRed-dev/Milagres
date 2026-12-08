// Funções compartilhadas pelas rotas da API (rodam na Cloudflare, não no navegador).

export function json(dados, status = 200) {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function rodadaAtual(db) {
  const r = await db.prepare("SELECT valor FROM config WHERE chave = 'rodada'").first();
  return r ? parseInt(r.valor, 10) : 1;
}

export async function listarPessoas(db) {
  const { results } = await db.prepare("SELECT id, ativo FROM pessoas").all();
  return results.map(p => ({ id: p.id, ativo: !!p.ativo }));
}

export function eleitorValido(e) {
  return typeof e === "string" && /^[A-Za-z0-9-]{8,64}$/.test(e);
}

async function sha256(texto) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}

export async function hashIp(request, sal) {
  const ip = request.headers.get("CF-Connecting-IP") || "local";
  return (await sha256(sal + "|" + ip)).slice(0, 32);
}

// Confere a senha da área restrita (guardada como segredo ADMIN_SENHA na Cloudflare).
// Bloqueia por 15 minutos após 10 tentativas erradas do mesmo endereço.
export async function exigirAdmin(request, env) {
  if (!env.ADMIN_SENHA) return json({ erro: "ADMIN_SENHA não configurada no servidor." }, 500);
  const db = env.DB;
  const ip = await hashIp(request, "login");
  const agora = Date.now();
  const limite = agora - 15 * 60 * 1000;

  const { n } = await db.prepare("SELECT COUNT(*) AS n FROM falhas_login WHERE ip = ? AND ts > ?").bind(ip, limite).first();
  if (n >= 10) return json({ erro: "Muitas tentativas. Tente mais tarde." }, 429);

  const cab = request.headers.get("Authorization") || "";
  const enviada = cab.startsWith("Bearer ") ? cab.slice(7) : "";
  const [a, b] = await Promise.all([sha256(enviada), sha256(env.ADMIN_SENHA)]);
  let dif = 0;
  for (let i = 0; i < a.length; i++) dif |= a.charCodeAt(i) ^ b.charCodeAt(i);

  if (dif !== 0) {
    await db.batch([
      db.prepare("INSERT INTO falhas_login (ip, ts) VALUES (?, ?)").bind(ip, agora),
      db.prepare("DELETE FROM falhas_login WHERE ts < ?").bind(limite),
    ]);
    return json({ erro: "Senha incorreta." }, 401);
  }
  return null; // ok
}

export async function lerCorpo(request) {
  try { return await request.json(); } catch (e) { return {}; }
}
