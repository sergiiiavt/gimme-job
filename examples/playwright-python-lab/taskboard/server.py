"""TaskBoard: the small web app the Playwright for Python lab tests against.

Standard library only. The server runs inside the pytest process on a free port,
so every pytest-xdist worker gets its own copy and its own data.
"""

from __future__ import annotations

import json
import secrets
import threading
import time
from dataclasses import dataclass, field
from http import HTTPStatus
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

STATIC = Path(__file__).parent / "static"
ACTIONABILITY_FIXTURE = Path(__file__).resolve().parents[3] / "public" / "playwright-lab" / "actionability.html"

USERS = {
    "alice@example.test": {"password": "alice-pass", "name": "Alice", "role": "member"},
    "admin@example.test": {"password": "admin-pass", "name": "Admin", "role": "admin"},
}
SEED_TASKS = [
    ("Write test plan", False),
    ("Review pull request", False),
    ("Update test data", True),
]
PAGES = {"/": "index.html", "/login": "login.html", "/tasks": "tasks.html"}
MAX_DELAY_MS = 3000


@dataclass
class State:
    lock: threading.Lock = field(default_factory=threading.Lock)
    sessions: dict[str, str] = field(default_factory=dict)
    tasks: dict[str, list[dict]] = field(default_factory=dict)
    next_id: int = 1

    def reset(self) -> None:
        with self.lock:
            self.tasks = {email: self._seed() for email in USERS}

    def _seed(self) -> list[dict]:
        seeded = []
        for title, done in SEED_TASKS:
            seeded.append({"id": self.next_id, "title": title, "done": done})
            self.next_id += 1
        return seeded


class Handler(BaseHTTPRequestHandler):
    server: TaskBoardServer

    def log_message(self, format: str, *args: object) -> None:  # keep pytest output clean
        pass

    # Routing -------------------------------------------------------------

    def do_GET(self) -> None:
        url = urlparse(self.path)
        if url.path in PAGES:
            return self._file(STATIC / PAGES[url.path], "text/html; charset=utf-8")
        if url.path == "/lab/actionability.html":
            return self._file(ACTIONABILITY_FIXTURE, "text/html; charset=utf-8")
        if url.path == "/app.css":
            return self._file(STATIC / "app.css", "text/css; charset=utf-8")
        if url.path == "/api/me":
            user = self._user()
            if not user:
                return self._json(HTTPStatus.UNAUTHORIZED, {"error": "not_signed_in"})
            profile = USERS[user]
            return self._json(HTTPStatus.OK, {"email": user, "name": profile["name"], "role": profile["role"]})
        if url.path == "/api/tasks":
            user = self._user()
            if not user:
                return self._json(HTTPStatus.UNAUTHORIZED, {"error": "not_signed_in"})
            query = parse_qs(url.query)
            delay = min(int(query.get("delay", ["0"])[0] or 0), MAX_DELAY_MS)
            if delay:
                time.sleep(delay / 1000)
            tasks = self.server.state.tasks[user]
            wanted = query.get("filter", ["all"])[0]
            if wanted == "active":
                tasks = [task for task in tasks if not task["done"]]
            elif wanted == "done":
                tasks = [task for task in tasks if task["done"]]
            return self._json(HTTPStatus.OK, tasks)
        return self._json(HTTPStatus.NOT_FOUND, {"error": "not_found"})

    def do_POST(self) -> None:
        url = urlparse(self.path)
        if url.path == "/api/login":
            body = self._body()
            profile = USERS.get(str(body.get("email", "")).lower())
            if not profile or profile["password"] != body.get("password"):
                return self._json(HTTPStatus.UNAUTHORIZED, {"error": "invalid_credentials"})
            token = secrets.token_urlsafe(16)
            with self.server.state.lock:
                self.server.state.sessions[token] = str(body["email"]).lower()
            cookie = f"session={token}; Path=/; HttpOnly; SameSite=Lax"
            return self._json(HTTPStatus.OK, {"name": profile["name"], "role": profile["role"]}, cookie)
        if url.path == "/api/logout":
            token = self._token()
            with self.server.state.lock:
                self.server.state.sessions.pop(token or "", None)
            return self._json(HTTPStatus.OK, {}, "session=; Path=/; Max-Age=0")
        if url.path == "/api/tasks":
            user = self._user()
            if not user:
                return self._json(HTTPStatus.UNAUTHORIZED, {"error": "not_signed_in"})
            title = str(self._body().get("title", "")).strip()
            if not title:
                return self._json(HTTPStatus.UNPROCESSABLE_ENTITY, {"error": "title_required"})
            with self.server.state.lock:
                task = {"id": self.server.state.next_id, "title": title, "done": False}
                self.server.state.next_id += 1
                self.server.state.tasks[user].append(task)
            return self._json(HTTPStatus.CREATED, task)
        if url.path == "/api/tasks/clear-completed":
            user = self._user()
            if not user:
                return self._json(HTTPStatus.UNAUTHORIZED, {"error": "not_signed_in"})
            if USERS[user]["role"] != "admin":
                return self._json(HTTPStatus.FORBIDDEN, {"error": "admin_only"})
            with self.server.state.lock:
                self.server.state.tasks[user] = [task for task in self.server.state.tasks[user] if not task["done"]]
            return self._json(HTTPStatus.OK, self.server.state.tasks[user])
        return self._json(HTTPStatus.NOT_FOUND, {"error": "not_found"})

    def do_PATCH(self) -> None:
        task = self._task()
        if task is None:
            return
        task["done"] = bool(self._body().get("done"))
        return self._json(HTTPStatus.OK, task)

    def do_DELETE(self) -> None:
        task = self._task()
        if task is None:
            return
        user = self._user()
        with self.server.state.lock:
            self.server.state.tasks[user] = [item for item in self.server.state.tasks[user] if item["id"] != task["id"]]
        self.send_response(HTTPStatus.NO_CONTENT)
        self.end_headers()

    # Helpers -------------------------------------------------------------

    def _task(self) -> dict | None:
        user = self._user()
        if not user:
            self._json(HTTPStatus.UNAUTHORIZED, {"error": "not_signed_in"})
            return None
        path = urlparse(self.path).path
        task_id = path.removeprefix("/api/tasks/")
        if not path.startswith("/api/tasks/") or not task_id.isdigit():
            self._json(HTTPStatus.NOT_FOUND, {"error": "not_found"})
            return None
        for task in self.server.state.tasks[user]:
            if task["id"] == int(task_id):
                return task
        self._json(HTTPStatus.NOT_FOUND, {"error": "not_found"})
        return None

    def _token(self) -> str | None:
        cookie = SimpleCookie(self.headers.get("Cookie", ""))
        return cookie["session"].value if "session" in cookie else None

    def _user(self) -> str | None:
        return self.server.state.sessions.get(self._token() or "")

    def _body(self) -> dict:
        length = int(self.headers.get("Content-Length", 0))
        if not length:
            return {}
        try:
            parsed = json.loads(self.rfile.read(length))
        except json.JSONDecodeError:
            return {}
        return parsed if isinstance(parsed, dict) else {}

    def _json(self, status: HTTPStatus, payload: object, cookie: str | None = None) -> None:
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        if cookie:
            self.send_header("Set-Cookie", cookie)
        self.end_headers()
        self.wfile.write(body)

    def _file(self, path: Path, content_type: str) -> None:
        body = path.read_bytes()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


class TaskBoardServer(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self) -> None:
        super().__init__(("127.0.0.1", 0), Handler)
        self.state = State()
        self.state.reset()

    @property
    def url(self) -> str:
        host, port = self.server_address[:2]
        return f"http://{host}:{port}"


def start_server() -> TaskBoardServer:
    server = TaskBoardServer()
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


if __name__ == "__main__":
    server = TaskBoardServer()
    print(f"TaskBoard is running at {server.url}")
    server.serve_forever()
