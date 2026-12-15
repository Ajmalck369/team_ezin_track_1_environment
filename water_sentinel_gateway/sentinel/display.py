"""Small-screen Tk dashboard. All IO is handled outside the Tk event loop."""

import tkinter as tk
import time


class Display:
    def __init__(self, root, provider, action, simulated=False, width=480, height=320):
        self.root, self.provider, self.action = root, provider, action
        self.simulated, self.page, self.offset = simulated, "Readings", 0
        self.width = width
        self.small = width < 400
        self.font = 9 if self.small else 11
        root.title("Water Sentinel | " + ("SIMULATED" if simulated else "HARDWARE"))
        root.geometry(f"{width}x{height}")
        root.configure(bg="#082c32")
        root.bind("<Escape>", lambda e: root.attributes("-fullscreen", False))
        root.bind(
            "<F11>",
            lambda e: root.attributes(
                "-fullscreen", not root.attributes("-fullscreen")
            ),
        )
        self.header = tk.Label(
            root,
            text="WATER SENTINEL   " + ("SIMULATED" if simulated else "HARDWARE"),
            bg="#082c32",
            fg="#ffce70",
            font=("Sans", self.font, "bold"),
        )
        self.header.pack(fill="x", pady=3)
        self.status = tk.Label(
            root, bg="#082c32", fg="#b8d8dc", font=("Sans", self.font - 1)
        )
        self.status.pack(fill="x")
        nav = tk.Frame(root, bg="#082c32")
        nav.pack(side="bottom", fill="x")
        pages = (
            ["Readings", "Events", "Controls"]
            if simulated
            else ["Readings", "Events", "Link"]
        )
        for page in pages:
            tk.Button(
                nav,
                text=page,
                command=lambda p=page: self.select(p),
                font=("Sans", self.font),
                bg="#15666b",
                fg="white",
                height=1,
            ).pack(side="left", fill="x", expand=True)
        tk.Button(
            nav, text="Next", command=self.next_page, font=("Sans", self.font), height=1
        ).pack(side="left")
        self.body = tk.Frame(root, bg="#082c32")
        self.body.pack(fill="both", expand=True, padx=5, pady=3)
        self.render()

    def select(self, page):
        self.page, self.offset = page, 0
        self.render(False)

    def next_page(self):
        self.offset += 1
        self.render(False)

    def label(self, parent, text, fg="white", size=None):
        w = tk.Label(
            parent,
            text=text,
            bg="#123e44",
            fg=fg,
            font=("Sans", size or self.font),
            wraplength=(
                self.width - 30 if parent is self.body else (self.width - 30) // 2
            ),
            justify="left",
        )
        w.pack(fill="x", pady=1)
        return w

    def render(self, schedule=True):
        data = self.provider()
        age = time.time() - data.get("timestamp", 0)
        self.status.config(
            text=(
                "Liwa demo" if self.simulated else data.get("device_id", "Pi gateway")
            )
            + " | "
            + ("STALE" if age > 15 else time.strftime("%H:%M:%S"))
            + " | "
            + data.get("link", "local")
        )
        for child in self.body.winfo_children():
            child.destroy()
        for n in range(4):
            self.body.rowconfigure(n, weight=0)
        if self.page == "Readings":
            readings = list(data.get("readings", {}).items())
            count = 4
            start = (self.offset % max(1, (len(readings) + count - 1) // count)) * count
            for n, (key, r) in enumerate(readings[start : start + count]):
                card = tk.Frame(self.body, bg="#123e44")
                card.grid(row=n // 2, column=n % 2, sticky="nsew", padx=2, pady=2)
                self.label(card, r.get("label", key), size=self.font - 1)
                value = r.get("value")
                self.label(
                    card,
                    ("--" if value is None else f"{value:.2f}")
                    + " "
                    + r.get("unit", ""),
                    fg="#68e2cd",
                    size=self.font + 5,
                )
                self.label(card, r.get("status", ""), fg="#ffce70", size=self.font - 2)
            for n in range(2):
                self.body.columnconfigure(n, weight=1)
                self.body.rowconfigure(n, weight=1)
        elif self.page == "Events":
            events = data.get("incidents", [])
            if not events:
                self.label(
                    self.body, "No incidents recorded.\nMonitoring enabled readings."
                )
            else:
                event = events[self.offset % len(events)]
                self.label(
                    self.body,
                    f"{self.offset%len(events)+1}/{len(events)}  " + event["title"],
                    fg="#ffce70",
                )
                self.label(self.body, event["status"] + " | " + event.get("time", ""))
                self.label(
                    self.body,
                    event.get("advice", "Review and confirm the reading."),
                    size=self.font - 1,
                )
                row = tk.Frame(self.body, bg="#082c32")
                row.pack(fill="x", side="bottom")
                for title, status in [
                    ("Acknowledge", "acknowledged"),
                    ("Resolve", "resolved"),
                ]:
                    tk.Button(
                        row,
                        text=title,
                        command=lambda s=status, i=event["id"]: self.action(
                            "incident", {"id": i, "status": s}
                        ),
                        font=("Sans", self.font),
                    ).pack(side="left", fill="x", expand=True)
        elif self.page == "Controls":
            options = [
                ("Normal", "normal"),
                ("High salt", "salt"),
                ("Cloudy water", "turbidity"),
                ("pH change", "ph"),
                ("Dry soil", "dry"),
                ("Hot water", "heat"),
                ("Low ORP", "orp"),
                ("Auto demo", "auto"),
            ]
            for i, (title, key) in enumerate(options):
                tk.Button(
                    self.body,
                    text=title,
                    command=lambda k=key: self.action("scenario", k),
                    bg="#15666b",
                    fg="white",
                    font=("Sans", self.font),
                ).grid(row=i // 2, column=i % 2, sticky="nsew", padx=2, pady=2)
            for n in range(2):
                self.body.columnconfigure(n, weight=1)
            for n in range(4):
                self.body.rowconfigure(n, weight=1)
        else:
            self.label(self.body, "HTTPS upload: " + data.get("link", "not configured"))
            self.label(self.body, "Queued packets: " + str(data.get("queued", 0)))
            self.label(
                self.body,
                "No simulated fallback. Missing sensors show --. Configure device addresses and calibration before use.",
                size=self.font - 1,
            )
        if schedule:
            self.root.after(1000, self.render)
