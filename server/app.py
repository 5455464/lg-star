"""LG STAR · 后端服务

一个进程同时干两件事：
  1. 提供 REST API（/api/*），数据落 SQLite
  2. 托管前端静态站点（/、/browse.html ...）

只依赖 Python 3.10+ 标准库，不需要 pip 安装。

启动：
    python3 server/app.py                     # 127.0.0.1:8000，静态根目录为项目根
    python3 server/app.py --host 0.0.0.0 --port 8080
    LGSTAR_ADMIN_TOKEN=xxx python3 server/app.py

环境变量：
    LGSTAR_ADMIN_TOKEN   写接口令牌（默认 lgstar-dev-token，生产必须改）
    LGSTAR_DB            数据库路径（默认 server/data/lgstar.db）
    LGSTAR_CORS_ORIGIN   允许的跨域来源（默认 *）
"""

from __future__ import annotations

import argparse
import json
import mimetypes
import os
import posixpath
import re
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

from store import Store, network_from_cards, now_iso

BASE_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BASE_DIR.parent
ADMIN_TOKEN = os.environ.get("LGSTAR_ADMIN_TOKEN", "lgstar-dev-token")
CORS_ORIGIN = os.environ.get("LGSTAR_CORS_ORIGIN", "*")
API_PREFIX = "/api/"

STORE = Store()


def json_bytes(payload: Any) -> bytes:
    return json.dumps(payload, ensure_ascii=False).encode("utf-8")


class Handler(BaseHTTPRequestHandler):
    server_version = "LGSTAR/1.0"
    protocol_version = "HTTP/1.1"

    # ---------- 工具 ----------
    def _cors(self) -> None:
        self.send_header("Access-Control-Allow-Origin", CORS_ORIGIN)
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Admin-Token")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")

    def _json(self, payload: Any, status: int = 200) -> None:
        body = json_bytes(payload)
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self._cors()
        self.end_headers()
        self.wfile.write(body)

    def _error(self, status: int, message: str) -> None:
        self._json({"ok": False, "error": message}, status)

    def _auth_ok(self) -> bool:
        token = self.headers.get("X-Admin-Token", "")
        return bool(ADMIN_TOKEN) and token == ADMIN_TOKEN

    def _body(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length") or 0)
        if not length:
            return {}
        raw = self.rfile.read(length)
        try:
            data = json.loads(raw.decode("utf-8"))
        except json.JSONDecodeError as exc:
            raise ValueError(f"JSON 解析失败：{exc}") from exc
        if not isinstance(data, dict):
            raise ValueError("请求体必须是 JSON 对象")
        return data

    def _client_ip(self) -> str:
        return self.headers.get("X-Forwarded-For") or self.client_address[0]

    # ---------- 路由 ----------
    def do_OPTIONS(self) -> None:  # noqa: N802
        self.send_response(204)
        self._cors()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self) -> None:  # noqa: N802
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path.startswith(API_PREFIX):
            return self._api_get(parsed)
        return self._static(parsed.path)

    def do_POST(self) -> None:  # noqa: N802
        parsed = urllib.parse.urlparse(self.path)
        if not parsed.path.startswith(API_PREFIX):
            return self._error(405, "只支持 GET")
        if not self._auth_ok():
            return self._error(401, "缺少或错误的 X-Admin-Token")
        try:
            body = self._body()
        except ValueError as exc:
            return self._error(400, str(exc))
        if parsed.path.rstrip("/") == "/api/cards":
            card = body.get("card") if isinstance(body.get("card"), dict) else body
            try:
                saved = STORE.upsert_card(card, ip=self._client_ip())
            except ValueError as exc:
                return self._error(400, str(exc))
            return self._json({"ok": True, "card": saved})
        return self._error(404, "接口不存在")

    def do_PUT(self) -> None:  # noqa: N802
        parsed = urllib.parse.urlparse(self.path)
        m = re.fullmatch(r"/api/cards/([^/]+)", parsed.path)
        if not m:
            return self._error(404, "接口不存在")
        if not self._auth_ok():
            return self._error(401, "缺少或错误的 X-Admin-Token")
        try:
            body = self._body()
        except ValueError as exc:
            return self._error(400, str(exc))
        body.setdefault("id", urllib.parse.unquote(m.group(1)))
        try:
            saved = STORE.upsert_card(body, ip=self._client_ip())
        except ValueError as exc:
            return self._error(400, str(exc))
        return self._json({"ok": True, "card": saved})

    def do_DELETE(self) -> None:  # noqa: N802
        parsed = urllib.parse.urlparse(self.path)
        m = re.fullmatch(r"/api/cards/([^/]+)", parsed.path)
        if not m:
            return self._error(404, "接口不存在")
        if not self._auth_ok():
            return self._error(401, "缺少或错误的 X-Admin-Token")
        ok = STORE.delete_card(urllib.parse.unquote(m.group(1)), ip=self._client_ip())
        if not ok:
            return self._error(404, "卡片不存在")
        return self._json({"ok": True})

    # ---------- API 读 ----------
    def _api_get(self, parsed: urllib.parse.ParseResult) -> None:
        path = parsed.path.rstrip("/")
        qs = urllib.parse.parse_qs(parsed.query)

        def q(name: str) -> str | None:
            v = qs.get(name)
            return v[0] if v else None

        if path == "/api/health":
            stats = STORE.stats()
            return self._json(
                {
                    "ok": True,
                    "service": "lgstar-backend",
                    "version": "1.0",
                    "cards": stats["total"],
                    "updatedAt": stats["updatedAt"],
                    "time": now_iso(),
                }
            )

        if path == "/api/cards":
            cards = STORE.list_cards(
                rank=q("rank"),
                society=q("society"),
                draw_style=q("drawStyle"),
                q=q("q"),
                limited=None if q("limited") is None else q("limited") == "1",
                limit=int(q("limit") or 200),
                offset=int(q("offset") or 0),
            )
            return self._json({"ok": True, "count": len(cards), "cards": cards})

        m = re.fullmatch(r"/api/cards/([^/]+)", path)
        if m:
            card = STORE.get_card(urllib.parse.unquote(m.group(1)))
            if not card:
                return self._error(404, "卡片不存在")
            return self._json({"ok": True, "card": card})

        if path == "/api/stats":
            return self._json({"ok": True, **STORE.stats()})

        if path == "/api/network":
            cards = STORE.list_cards(limit=500)
            return self._json({"ok": True, **network_from_cards(cards)})

        if path == "/api/events":
            return self._json({"ok": True, "events": STORE.recent_events(int(q("limit") or 20))})

        return self._error(404, "接口不存在")

    # ---------- 静态站点 ----------
    def _static(self, url_path: str) -> None:
        rel = urllib.parse.unquote(url_path)
        if rel in ("", "/"):
            rel = "/index.html"
        safe = posixpath.normpath(rel).lstrip("/")
        target = (PROJECT_ROOT / safe).resolve()
        try:
            target.relative_to(PROJECT_ROOT)
        except ValueError:
            return self._error(403, "路径越界")
        if target.is_dir():
            target = target / "index.html"
        if not target.exists():
            return self._error(404, "文件不存在")
        ctype = mimetypes.guess_type(str(target))[0] or "application/octet-stream"
        if ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
            ctype += "; charset=utf-8"
        data = target.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        # HTML 不缓存，静态资源短缓存（改样式立刻生效）
        if target.suffix == ".html":
            self.send_header("Cache-Control", "no-cache")
        else:
            self.send_header("Cache-Control", "public, max-age=300")
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, fmt: str, *args: Any) -> None:
        print(f"[{self.log_date_time_string()}] {fmt % args}", flush=True)


def main() -> None:
    ap = argparse.ArgumentParser(description="LG STAR 后端（API + 静态站点）")
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=int(os.environ.get("PORT", 8000)))
    ap.add_argument("--db", default=None, help="数据库路径")
    args = ap.parse_args()
    if args.db:
        globals()["STORE"] = Store(args.db)
    srv = ThreadingHTTPServer((args.host, args.port), Handler)
    srv.daemon_threads = True
    print(f"LG STAR backend  →  http://{args.host}:{args.port}/", flush=True)
    print(f"  API      : http://{args.host}:{args.port}/api/health", flush=True)
    print(f"  DB       : {STORE.db_path}", flush=True)
    print(f"  Auth     : X-Admin-Token: {'*' * 6 if ADMIN_TOKEN else '(disabled)'}", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nbye", flush=True)


if __name__ == "__main__":
    main()