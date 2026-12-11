-- LG STAR · 档案库数据库结构（SQLite）
-- 卡片正文以 JSON 存储（前端字段结构复杂且会演进），
-- 同时把常用筛选字段拍平成列，保证索引与查询速度。

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS cards (
  id          TEXT PRIMARY KEY,          -- STAR0012
  sort        INTEGER NOT NULL DEFAULT 0,
  name        TEXT NOT NULL,
  name_en     TEXT,
  rank        TEXT,                      -- S / A / B / C
  society     TEXT,                      -- LG社团 / 未归属
  draw_style  TEXT,                      -- 细柴 / 粗柴 / 组柴
  theme       TEXT,                      -- blackgold / star012 ...
  limited     INTEGER NOT NULL DEFAULT 0,
  exclusive   INTEGER NOT NULL DEFAULT 0,
  payload     TEXT NOT NULL,             -- 完整卡片 JSON
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cards_rank    ON cards(rank);
CREATE INDEX IF NOT EXISTS idx_cards_society ON cards(society);
CREATE INDEX IF NOT EXISTS idx_cards_sort    ON cards(sort);

CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY,
  value TEXT
);

-- 写入审计：谁在什么时候改了哪张卡
CREATE TABLE IF NOT EXISTS events (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  at       TEXT NOT NULL,
  action   TEXT NOT NULL,   -- create / update / delete / seed
  card_id  TEXT,
  ip       TEXT,
  note     TEXT
);