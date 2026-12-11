"""LG STAR · 数据访问层（SQLite）

只依赖 Python 标准库，不需要 pip 安装任何东西。
卡片正文整体存进 payload（JSON 文本），同时把常用筛选项拍平成列。
"""

from __future__ import annotations

import json
import os
import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable

BASE_DIR = Path(__file__).resolve().parent
SCHEMA = BASE_DIR / "schema.sql"
SEED = BASE_DIR / "seed" / "cards.json"
DEFAULT_DB = BASE_DIR / "data" / "lgstar.db"

_lock = threading.Lock()


def now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


class Store:
    def __init__(self, db_path: str | os.PathLike | None = None):
        self.db_path = Path(db_path or os.environ.get("LGSTAR_DB") or DEFAULT_DB)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        with self._conn() as con:
            con.executescript(SCHEMA.read_text(encoding="utf-8"))
        self.seed_if_empty()

    # ---------- 基础 ----------
    def _conn(self) -> sqlite3.Connection:
        con = sqlite3.connect(self.db_path, timeout=10)
        con.row_factory = sqlite3.Row
        return con

    def _log(self, con: sqlite3.Connection, action: str, card_id: str | None, ip: str, note: str = "") -> None:
        con.execute(
            "INSERT INTO events (at, action, card_id, ip, note) VALUES (?,?,?,?,?)",
            (now_iso(), action, card_id, ip, note),
        )

    # ---------- 种子 ----------
    def seed_if_empty(self) -> int:
        with self._conn() as con:
            n = con.execute("SELECT COUNT(*) AS c FROM cards").fetchone()["c"]
            if n:
                return 0
            if not SEED.exists():
                return 0
            data = json.loads(SEED.read_text(encoding="utf-8"))
            self._insert_many(con, data.get("cards", []))
            con.execute("INSERT OR REPLACE INTO meta (key, value) VALUES ('version', ?)", (data.get("version", ""),))
            con.execute("INSERT OR REPLACE INTO meta (key, value) VALUES ('seeded_at', ?)", (now_iso(),))
            self._log(con, "seed", None, "system", f"{len(data.get('cards', []))} cards")
            return len(data.get("cards", []))

    def _row_values(self, card: dict[str, Any], sort: int, created: str) -> tuple:
        return (
            card.get("id"),
            sort,
            card.get("name") or "",
            card.get("nameEn") or "",
            card.get("rank") or "",
            card.get("society") or "",
            card.get("drawStyle") or "",
            card.get("theme") or "",
            1 if card.get("limited") else 0,
            1 if card.get("exclusive") else 0,
            json.dumps(card, ensure_ascii=False),
            created,
            now_iso(),
        )

    def _insert_many(self, con: sqlite3.Connection, cards: Iterable[dict[str, Any]]) -> None:
        for i, card in enumerate(cards):
            if not card.get("id"):
                continue
            con.execute(
                """INSERT OR REPLACE INTO cards
                   (id, sort, name, name_en, rank, society, draw_style, theme,
                    limited, exclusive, payload, created_at, updated_at)
                   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                self._row_values(card, i, now_iso()),
            )

    # ---------- 读 ----------
    def list_cards(
        self,
        rank: str | None = None,
        society: str | None = None,
        draw_style: str | None = None,
        q: str | None = None,
        limited: bool | None = None,
        limit: int = 200,
        offset: int = 0,
    ) -> list[dict[str, Any]]:
        sql = "SELECT payload FROM cards WHERE 1=1"
        args: list[Any] = []
        if rank:
            sql += " AND rank = ?"
            args.append(rank)
        if society:
            sql += " AND society = ?"
            args.append(society)
        if draw_style:
            sql += " AND draw_style = ?"
            args.append(draw_style)
        if limited is not None:
            sql += " AND limited = ?"
            args.append(1 if limited else 0)
        if q:
            sql += " AND (name LIKE ? OR name_en LIKE ? OR payload LIKE ?)"
            like = f"%{q}%"
            args += [like, like, like]
        sql += " ORDER BY sort ASC, id ASC LIMIT ? OFFSET ?"
        args += [max(1, min(limit, 500)), max(0, offset)]
        with self._conn() as con:
            rows = con.execute(sql, args).fetchall()
        return [json.loads(r["payload"]) for r in rows]

    def get_card(self, card_id: str) -> dict[str, Any] | None:
        with self._conn() as con:
            row = con.execute("SELECT payload FROM cards WHERE id = ?", (card_id,)).fetchone()
            if row:
                return json.loads(row["payload"])
            row = con.execute(
                "SELECT payload FROM cards WHERE payload LIKE ? LIMIT 1", (f'%"{card_id}"%',)
            ).fetchone()
            return json.loads(row["payload"]) if row else None

    def stats(self) -> dict[str, Any]:
        with self._conn() as con:
            total = con.execute("SELECT COUNT(*) c FROM cards").fetchone()["c"]
            ranks = {
                r["rank"]: r["c"]
                for r in con.execute("SELECT rank, COUNT(*) c FROM cards GROUP BY rank ORDER BY rank").fetchall()
            }
            limited = con.execute("SELECT COUNT(*) c FROM cards WHERE limited = 1").fetchone()["c"]
            societies = [
                dict(r) for r in con.execute("SELECT society, COUNT(*) c FROM cards GROUP BY society").fetchall()
            ]
            updated = con.execute("SELECT MAX(updated_at) u FROM cards").fetchone()["u"]
            meta = {r["key"]: r["value"] for r in con.execute("SELECT key, value FROM meta").fetchall()}
        return {
            "total": total,
            "ranks": ranks,
            "limited": limited,
            "societies": societies,
            "updatedAt": updated,
            "meta": meta,
        }

    # ---------- 写 ----------
    def upsert_card(self, card: dict[str, Any], ip: str = "") -> dict[str, Any]:
        if not card.get("id"):
            raise ValueError("卡片缺少 id")
        with _lock, self._conn() as con:
            exists = con.execute("SELECT sort, created_at FROM cards WHERE id = ?", (card["id"],)).fetchone()
            if exists:
                sort, created = exists["sort"], exists["created_at"]
                action = "update"
            else:
                sort = con.execute("SELECT COALESCE(MAX(sort), -1) + 1 s FROM cards").fetchone()["s"]
                created = now_iso()
                action = "create"
            con.execute(
                """INSERT OR REPLACE INTO cards
                   (id, sort, name, name_en, rank, society, draw_style, theme,
                    limited, exclusive, payload, created_at, updated_at)
                   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                self._row_values(card, sort, created),
            )
            self._log(con, action, card["id"], ip)
        return card

    def delete_card(self, card_id: str, ip: str = "") -> bool:
        with _lock, self._conn() as con:
            cur = con.execute("DELETE FROM cards WHERE id = ?", (card_id,))
            if cur.rowcount:
                self._log(con, "delete", card_id, ip)
            return bool(cur.rowcount)

    def recent_events(self, limit: int = 20) -> list[dict[str, Any]]:
        with self._conn() as con:
            rows = con.execute(
                "SELECT at, action, card_id, ip, note FROM events ORDER BY id DESC LIMIT ?",
                (max(1, min(limit, 100)),),
            ).fetchall()
        return [dict(r) for r in rows]


def network_from_cards(cards: list[dict[str, Any]]) -> dict[str, Any]:
    """把卡片关系拍平成图数据：作者 / 社团 / 师承。"""
    nodes: dict[str, dict[str, Any]] = {}
    links: list[dict[str, str]] = []
    societies = {c.get("society") for c in cards if c.get("society")}
    mentors = {c.get("mentor") for c in cards if c.get("mentor")}
    for s in societies:
        nodes[f"s-{s}"] = {"id": f"s-{s}", "type": "society", "label": s}
    for m in mentors:
        nodes[f"m-{m}"] = {"id": f"m-{m}", "type": "mentor", "label": m}
    for c in cards:
        nid = f"a-{c['id']}"
        nodes[nid] = {"id": nid, "type": "author", "label": c.get("name", ""), "cardId": c["id"]}
        if c.get("society"):
            links.append({"source": nid, "target": f"s-{c['society']}", "kind": "society"})
        if c.get("mentor"):
            links.append({"source": nid, "target": f"m-{c['mentor']}", "kind": "mentor"})
    return {"nodes": list(nodes.values()), "links": links}