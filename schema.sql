-- Banco de dados (Cloudflare D1). Rode uma vez:
--   npx wrangler d1 execute milagres --remote --file=schema.sql

CREATE TABLE IF NOT EXISTS config (
  chave TEXT PRIMARY KEY,
  valor TEXT NOT NULL
);
INSERT OR IGNORE INTO config (chave, valor) VALUES ('rodada', '1');

CREATE TABLE IF NOT EXISTS pessoas (
  id    TEXT PRIMARY KEY,
  ativo INTEGER NOT NULL DEFAULT 1
);
INSERT OR IGNORE INTO pessoas (id) VALUES
  ('lankaster'), ('balu'), ('hunter'), ('euli'), ('fireen'), ('red');

CREATE TABLE IF NOT EXISTS votos (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  rodada    INTEGER NOT NULL,
  pessoa    TEXT NOT NULL,
  eleitor   TEXT NOT NULL,
  ip_hash   TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (rodada, eleitor)
);
CREATE INDEX IF NOT EXISTS idx_votos_ip ON votos (rodada, ip_hash);

CREATE TABLE IF NOT EXISTS falhas_login (
  ip TEXT NOT NULL,
  ts INTEGER NOT NULL
);
