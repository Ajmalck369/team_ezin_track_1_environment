import json, sqlite3, threading, time, uuid


class Store:
    def __init__(self, path):
        self.lock = threading.RLock()
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.db.executescript(
            "CREATE TABLE IF NOT EXISTS queue(id TEXT PRIMARY KEY,payload TEXT); CREATE TABLE IF NOT EXISTS incidents(id TEXT PRIMARY KEY,sensor TEXT,title TEXT,status TEXT,advice TEXT,time TEXT);"
        )
        self.db.commit()

    def enqueue(self, packet):
        with self.lock:
            self.db.execute(
                "INSERT INTO queue VALUES (?,?)",
                (packet["packet_id"], json.dumps(packet)),
            )
            self.db.commit()

    def pending(self, limit=10):
        with self.lock:
            return [
                (i, json.loads(p))
                for i, p in self.db.execute(
                    "SELECT id,payload FROM queue ORDER BY rowid LIMIT ?", (limit,)
                )
            ]

    def sent(self, key):
        with self.lock:
            self.db.execute("DELETE FROM queue WHERE id=?", (key,))
            self.db.commit()

    def count(self):
        with self.lock:
            return self.db.execute("SELECT count(*) FROM queue").fetchone()[0]

    def incidents(self):
        with self.lock:
            rows = self.db.execute(
                "SELECT id,title,status,advice,time FROM incidents ORDER BY rowid DESC LIMIT 100"
            ).fetchall()
            return [
                dict(zip(["id", "title", "status", "advice", "time"], r)) for r in rows
            ]

    def alert(self, sensor, title):
        with self.lock:
            if self.db.execute(
                "SELECT id FROM incidents WHERE sensor=? AND status!='resolved'",
                (sensor,),
            ).fetchone():
                return
            self.db.execute(
                "INSERT INTO incidents VALUES (?,?,?,?,?,?)",
                (
                    str(uuid.uuid4()),
                    sensor,
                    title,
                    "open",
                    "Confirm calibration and inspect a sample before acting.",
                    time.strftime("%Y-%m-%d %H:%M:%S"),
                ),
            )
            self.db.commit()

    def update(self, key, status):
        if status not in ("acknowledged", "resolved"):
            raise ValueError("Invalid incident status")
        with self.lock:
            self.db.execute("UPDATE incidents SET status=? WHERE id=?", (status, key))
            self.db.commit()
