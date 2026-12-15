"""Authenticated development ingestion API; place behind HTTPS for remote use."""

import argparse, hmac, json, os, sqlite3, threading, time
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler


class Repository:
    def __init__(self, path):
        self.lock = threading.Lock()
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.db.execute(
            "CREATE TABLE IF NOT EXISTS packets(id TEXT PRIMARY KEY,received REAL,payload TEXT)"
        )
        self.db.commit()

    def insert(self, p):
        if (
            not isinstance(p, dict)
            or p.get("mode") != "hardware"
            or not isinstance(p.get("readings"), dict)
        ):
            raise ValueError("Invalid telemetry")
        for key in ["packet_id", "device_id"]:
            if not isinstance(p.get(key), str) or not 1 <= len(p[key]) <= 120:
                raise ValueError("Invalid identifier")
        with self.lock:
            self.db.execute(
                "INSERT OR IGNORE INTO packets VALUES(?,?,?)",
                (p["packet_id"], time.time(), json.dumps(p)),
            )
            self.db.commit()

    def latest(self):
        with self.lock:
            r = self.db.execute(
                "SELECT payload FROM packets ORDER BY received DESC LIMIT 1"
            ).fetchone()
        return json.loads(r[0]) if r else None


def make_handler(repo, token):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def reply(self, status, body):
            data = json.dumps(body).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def authorized(self):
            if not hmac.compare_digest(
                self.headers.get("Authorization", ""), "Bearer " + token
            ):
                self.reply(401, {"error": "Unauthorized"})
                return False
            return True

        def do_GET(self):
            if not self.authorized():
                return
            if self.path != "/api/latest":
                self.reply(404, {"error": "Not found"})
                return
            self.reply(200, {"packet": repo.latest()})

        def do_POST(self):
            if not self.authorized():
                return
            if self.path != "/api/telemetry":
                self.reply(404, {"error": "Not found"})
                return
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if not 0 < length <= 262144:
                    self.reply(413, {"error": "Invalid packet size"})
                    return
                packet = json.loads(self.rfile.read(length))
                if not isinstance(packet, dict) or self.headers.get(
                    "Idempotency-Key"
                ) != packet.get("packet_id"):
                    raise ValueError("Idempotency key mismatch")
                repo.insert(packet)
                self.reply(200, {"accepted": packet["packet_id"]})
            except (ValueError, TypeError):
                self.reply(400, {"error": "Invalid telemetry"})

        def setup(self):
            super().setup()
            self.connection.settimeout(10)

    return Handler


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--host", default="127.0.0.1")
    p.add_argument("--port", type=int, default=8090)
    p.add_argument("--database", default="telemetry.sqlite")
    a = p.parse_args()
    token = os.environ.get("SENTINEL_TOKEN", "")
    if len(token) < 16:
        raise SystemExit(
            "Set SENTINEL_TOKEN to a strong value of at least 16 characters"
        )
    ThreadingHTTPServer(
        (a.host, a.port), make_handler(Repository(a.database), token)
    ).serve_forever()
