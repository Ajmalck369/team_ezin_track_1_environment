import json, tempfile, unittest, threading, urllib.request, urllib.error
from pathlib import Path
from sentinel.drivers import parse_temperature, calibrate, Readers
from sentinel.storage import Store
from sentinel.gateway import Gateway
from sentinel.uplink import Uplink
from server.receiver import Repository, make_handler
from http.server import ThreadingHTTPServer


class Tests(unittest.TestCase):
    def test_crc(self):
        self.assertEqual(parse_temperature("aa crc=aa YES\naa t=23500"), 23.5)
        with self.assertRaises(ValueError):
            parse_temperature("aa NO\naa t=23500")

    def test_calibration(self):
        self.assertEqual(calibrate(2, [[1, 4], [3, 8]]), 6)
        with self.assertRaises(ValueError):
            calibrate(4, [[1, 4], [3, 8]])
        with self.assertRaises(ValueError):
            calibrate(1, [[1, 4], [1, 8]])

    def test_missing_sensor(self):
        data = Readers().sample(
            [
                {
                    "id": "t",
                    "label": "T",
                    "unit": "C",
                    "driver": "ds18b20",
                    "device_id": "28-NOT_PRESENT",
                    "enabled": True,
                }
            ]
        )
        self.assertIsNone(data["t"]["value"])
        self.assertEqual(data["t"]["status"], "sensor error")

    def test_queue_and_incidents(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "db"
            s = Store(p)
            s.enqueue({"packet_id": "p"})
            s.alert("ec", "High EC")
            s.alert("ec", "High EC")
            self.assertEqual(len(s.incidents()), 1)
            s.update(s.incidents()[0]["id"], "acknowledged")
            s2 = Store(p)
            self.assertEqual(s2.count(), 1)
            self.assertEqual(s2.incidents()[0]["status"], "acknowledged")
            s2.sent("p")
            self.assertEqual(s2.count(), 0)

    def test_default_no_invented_measurements(self):
        with tempfile.TemporaryDirectory() as d:
            c = json.loads(Path("config.example.json").read_text())
            g = Gateway(c, d)
            g.poll_once()
            self.assertTrue(
                all(r["value"] is None for r in g.snapshot()["readings"].values())
            )
            self.assertEqual(g.store.count(), 1)

    def test_tls_required(self):
        with self.assertRaises(ValueError):
            Uplink({"url": "http://example.com"}).send({"packet_id": "p"})

    def test_server_auth_and_dedup(self):
        with tempfile.TemporaryDirectory() as d:
            repo = Repository(Path(d) / "db")
            server = ThreadingHTTPServer(
                ("127.0.0.1", 0), make_handler(repo, "test-token-long-enough")
            )
            thread = threading.Thread(target=server.serve_forever)
            thread.start()
            try:
                base = "http://127.0.0.1:" + str(server.server_port)
                with self.assertRaises(urllib.error.HTTPError) as error:
                    urllib.request.urlopen(base + "/api/latest")
                self.assertEqual(error.exception.code, 401)
                packet = {
                    "packet_id": "p",
                    "device_id": "pi",
                    "mode": "hardware",
                    "readings": {},
                }
                for _ in range(2):
                    request = urllib.request.Request(
                        base + "/api/telemetry",
                        data=json.dumps(packet).encode(),
                        headers={
                            "Authorization": "Bearer test-token-long-enough",
                            "Idempotency-Key": "p",
                        },
                    )
                    with urllib.request.urlopen(request) as r:
                        self.assertEqual(r.status, 200)
                self.assertEqual(
                    repo.db.execute("SELECT count(*) FROM packets").fetchone()[0], 1
                )
                self.assertEqual(repo.latest()["packet_id"], "p")
            finally:
                server.shutdown()
                server.server_close()
                thread.join()


if __name__ == "__main__":
    unittest.main()
