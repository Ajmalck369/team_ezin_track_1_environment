import argparse, json, signal, time
from pathlib import Path
from sentinel.gateway import Gateway


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--config", default="config.json")
    p.add_argument("--data", default="data")
    p.add_argument("--headless", action="store_true")
    p.add_argument("--once", action="store_true")
    p.add_argument("--fullscreen", action="store_true")
    p.add_argument("--width", type=int, default=480)
    p.add_argument("--height", type=int, default=320)
    a = p.parse_args()
    gateway = Gateway(json.loads(Path(a.config).read_text()), a.data)
    if a.once:
        gateway.poll_once()
        print(json.dumps(gateway.snapshot(), indent=2))
        return
    gateway.start()
    try:
        if a.headless:
            signal.signal(signal.SIGTERM, lambda *args: gateway.stop.set())
            while not gateway.stop.wait(1):
                pass
        else:
            import tkinter as tk
            from sentinel.display import Display

            root = tk.Tk()
            root.attributes("-fullscreen", a.fullscreen)
            Display(root, gateway.snapshot, gateway.action, False, a.width, a.height)
            root.mainloop()
    except KeyboardInterrupt:
        pass
    finally:
        gateway.close()


if __name__ == "__main__":
    main()
