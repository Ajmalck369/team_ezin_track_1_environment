import json, threading, time, uuid
from pathlib import Path
from .drivers import Readers
from .storage import Store
from .uplink import Uplink


class Gateway:
    def __init__(self, config, data_dir):
        self.config = config
        self.path = Path(data_dir)
        self.path.mkdir(parents=True, exist_ok=True)
        self.store = Store(self.path / "gateway.sqlite")
        self.readers = Readers()
        self.stop = threading.Event()
        self.lock = threading.Lock()
        self.link = "not configured"
        self.current = {
            "timestamp": 0,
            "device_id": config["device_id"],
            "readings": {},
        }
        self.uplink = Uplink(config.get("uplink", {}))

    def action(self, kind, value):
        if kind == "incident":
            self.store.update(value["id"], value["status"])

    def snapshot(self):
        with self.lock:
            data = dict(self.current)
        data.update(
            incidents=self.store.incidents(), link=self.link, queued=self.store.count()
        )
        return data

    def poll_once(self):
        readings = self.readers.sample(self.config["sensors"])
        for c in self.config["sensors"]:
            r = readings[c["id"]]
            v = r["value"]
            limits = c.get("limits", {})
            if v is not None and (
                (limits.get("min") is not None and v < limits["min"])
                or (limits.get("max") is not None and v > limits["max"])
            ):
                self.store.alert(c["id"], c["label"] + " outside configured range")
        packet = {
            "packet_id": str(uuid.uuid4()),
            "device_id": self.config["device_id"],
            "timestamp": time.time(),
            "mode": "hardware",
            "readings": readings,
            "incidents": self.store.incidents(),
        }
        with self.lock:
            self.current = packet
        temp = self.path / "latest.tmp"
        temp.write_text(json.dumps(self.snapshot(), indent=2))
        temp.replace(self.path / "latest.json")
        if self.store.count() < int(self.config.get("max_queue", 10000)):
            self.store.enqueue(packet)
        else:
            self.store.alert("storage", "Upload queue full; new telemetry not queued")

    def poll_loop(self):
        while not self.stop.is_set():
            try:
                self.poll_once()
            except Exception as e:
                self.store.alert("gateway", "Gateway error: " + str(e)[:80])
            self.stop.wait(max(1, float(self.config.get("sample_seconds", 5))))

    def upload_loop(self):
        delay = 2
        while not self.stop.is_set():
            if not self.config.get("uplink", {}).get("url"):
                self.link = "not configured"
                self.stop.wait(5)
                continue
            try:
                pending = self.store.pending()
                for key, packet in pending:
                    if self.stop.is_set():
                        break
                    self.uplink.send(packet)
                    self.store.sent(key)
                if pending:
                    self.link = (
                        "upload accepted" if self.store.count() == 0 else "uploading"
                    )
                delay = 2
            except Exception as e:
                self.link = "retry: " + type(e).__name__
                delay = min(60, delay * 2)
            self.stop.wait(delay)

    def start(self):
        self.threads = [
            threading.Thread(target=f, daemon=True)
            for f in (self.poll_loop, self.upload_loop)
        ]
        for t in self.threads:
            t.start()

    def close(self):
        self.stop.set()
        for t in getattr(self, "threads", []):
            t.join(timeout=12)
