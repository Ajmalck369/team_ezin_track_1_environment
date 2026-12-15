import React, { useEffect, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Tooltip } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import {
  Card,
  Badge,
  Field,
  Stats,
  Empty,
  Modal,
  Download,
  FileInput,
  Spark,
} from "./ui";
import { initial, request, pi_mode } from "./store";
import { metrics, scenarios, estimate } from "./model";
const nav = [
  ["overview", "◈", "Overview", "نظرة عامة"],
  ["farms", "⌖", "Farm network", "المزارع"],
  ["alerts", "◎", "Incidents", "التنبيهات"],
  ["plots", "▦", "Farm planning", "تخطيط المزرعة"],
  ["livestock", "♧", "Livestock care", "رعاية المواشي"],
  ["volunteers", "♧", "Community response", "المتطوعون"],
  ["sources", "⇄", "Data connections", "مصادر البيانات"],
  ["settings", "⚙", "Demo controls", "إعدادات العرض"],
];
export default function App() {
  const [logged, setLogged] = useState(
      sessionStorage.getItem("ws_login") === "yes",
    ),
    [auth, setAuth] = useState({ username: "", password: "" }),
    [lang, setLang] = useState("en"),
    [page, setPage] = useState("overview"),
    [state, setState] = useState(initial),
    [selected, setSelected] = useState("farm_1"),
    [error, setError] = useState(""),
    [toast, setToast] = useState(""),
    [modal, setModal] = useState(null),
    [note, setNote] = useState(""),
    [plot, setPlot] = useState({
      name: "",
      crop: "Date palms",
      length: 50,
      width: 40,
      eto: 5,
      kc: 0.7,
      efficiency: 85,
      work_rate: 1000,
      yield_rate: 0.5,
      photo: "",
    }),
    [record, setRecord] = useState({}),
    [weather, setWeather] = useState(null),
    [paused, setPaused] = useState(false);
  const t = (en, ar) => (lang === "ar" ? ar : en);
  const farm = state.farms.find((x) => x.id === selected) || state.farms[0];
  async function act(type, payload = {}) {
    try {
      let s = await request(type, payload);
      setState(s);
      setError("");
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  }
  function notify(message) {
    setToast(message);
    setTimeout(() => setToast(""), 3500);
  }
  useEffect(() => {
    if (!logged || paused) return;
    act("state");
    let id = setInterval(() => act("state"), 3000);
    return () => clearInterval(id);
  }, [logged, paused]);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const open = state.alerts.filter((a) => a.status !== "resolved");
  async function saveRecord(collection, value) {
    if (await act("record", { collection, record: value })) {
      setModal(null);
      setRecord({});
      notify("Record saved");
    }
  }
  if (!logged)
    return (
      <div className="login">
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            if (auth.username === "admin" && auth.password === "admin") {
              setLogged(true);
              sessionStorage.setItem("ws_login", "yes");
              setError("");
            } else setError("Use the demonstration credentials shown below.");
          }}
        >
          <div className="brand">
            <b className="brand-icon">≈</b>
            <div>
              Water Sentinel<small>AL DHAFRA</small>
            </div>
          </div>
          <p className="eyebrow">Operations workspace</p>
          <h1>
            Water insight.
            <br />
            Earlier action.
          </h1>
          <p>
            Monitor your demonstration farm network and explore response
            workflows.
          </p>
          <div className="notice">
            SIMULATED SENSOR DEMO
            <br />
            Login: <b>admin</b> / <b>admin</b>. This frontend gate is not
            security. Use fictional data only.
          </div>
          <Field
            label="Username"
            value={auth.username}
            onChange={(e) => setAuth({ ...auth, username: e.target.value })}
            required
          />
          <Field
            label="Password"
            type="password"
            value={auth.password}
            onChange={(e) => setAuth({ ...auth, password: e.target.value })}
            required
          />
          {error && <div className="error">{error}</div>}
          <button style={{ width: "100%" }}>Open workspace →</button>
        </form>
      </div>
    );
  return (
    <div className="layout" dir={lang === "ar" ? "rtl" : "ltr"}>
      <aside className="sidebar">
        <div className="brand">
          <b className="brand-icon">≈</b>
          <div>
            Water Sentinel<small>AL DHAFRA</small>
          </div>
        </div>
        <nav>
          {nav.map(([id, icon, en, ar]) => (
            <button
              key={id}
              className={page === id ? "active" : ""}
              onClick={() => setPage(id)}
            >
              <i>{icon}</i>
              {t(en, ar)}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Badge>DEMO WORKSPACE</Badge>
          <p>
            Fictional locations and synthetic readings. No physical sensors
            connected.
          </p>
          <button
            className="quiet"
            onClick={() => {
              sessionStorage.removeItem("ws_login");
              setLogged(false);
            }}
          >
            Sign out
          </button>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div>
            <strong>{t("Liwa operations", "عمليات ليوا")}</strong>
            <small>
              {" "}
              /{" "}
              {pi_mode ? "Python gateway + SQLite" : "Standalone browser demo"}
            </small>
          </div>
          <div className="row">
            <Badge tone="warning">SIMULATED</Badge>
            <button
              className="quiet"
              onClick={() => setLang(lang === "en" ? "ar" : "en")}
            >
              {lang === "en" ? "العربية" : "English"}
            </button>
            <span className="pill-icon">A</span>
          </div>
        </header>
        <div className="content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">WATER • LAND • LIVELIHOODS</p>
              <h1>
                {t(
                  nav.find((x) => x[0] === page)[2],
                  nav.find((x) => x[0] === page)[3],
                )}
              </h1>
              <p className="subtle">
                Illustrative farm network · Liwa, Al Dhafra
              </p>
            </div>
            <Download
              data={state}
              name="water_sentinel_simulated_export.json"
            />
          </div>
          {error && (
            <div role="alert" className="error">
              {error}
            </div>
          )}
          {(page === "overview" || page === "farms") && (
            <>
              <Stats
                items={[
                  [
                    t("Connected nodes", "الأجهزة المتصلة"),
                    state.farms.filter((f) => f.online).length +
                      "/" +
                      state.farms.length,
                    "Simulated Raspberry Pi gateways",
                  ],
                  ["Active incidents", open.length, "Demonstration events"],
                  [
                    "Selected EC",
                    farm.values.ec + " mS/cm",
                    "Synthetic conductivity",
                  ],
                  [
                    "Last refresh",
                    state.updated_at
                      ? new Date(state.updated_at).toLocaleTimeString()
                      : "—",
                    paused ? "Simulation paused" : "Updates every 3 seconds",
                  ],
                ]}
              />
              <div className="wide-grid">
                <Card
                  title="Farm network"
                  actions={<Badge>ILLUSTRATIVE LOCATIONS</Badge>}
                >
                  <div className="map">
                    <MapContainer
                      center={[23.125, 53.76]}
                      zoom={11}
                      scrollWheelZoom={false}
                    >
                      <TileLayer
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        attribution="&copy; OpenStreetMap contributors"
                      />
                      {state.farms.map((f) => (
                        <CircleMarker
                          key={f.id}
                          center={[f.lat, f.lon]}
                          radius={f.id === selected ? 13 : 9}
                          pathOptions={{
                            color: "#fff",
                            weight: 3,
                            fillColor:
                              f.scenario === "normal" ? "#087f72" : "#d69236",
                            fillOpacity: 1,
                          }}
                          eventHandlers={{ click: () => setSelected(f.id) }}
                        >
                          <Tooltip>
                            {f.name} · {f.node}
                          </Tooltip>
                        </CircleMarker>
                      ))}
                    </MapContainer>
                  </div>
                  <p className="subtle">
                    Map tiles require internet. Choose a farm from the list if
                    tiles are unavailable.
                  </p>
                </Card>
                <Card title="Select a station">
                  {state.farms.map((f) => (
                    <div
                      key={f.id}
                      className={
                        "farm-row " + (f.id === selected ? "active" : "")
                      }
                      onClick={() => setSelected(f.id)}
                    >
                      <div>
                        <strong>{f.name}</strong>
                        <small>
                          {f.node} · {f.crop}
                        </small>
                      </div>
                      <Badge tone={f.scenario === "normal" ? "" : "warning"}>
                        {f.online ? "DEMO" : "OFFLINE"}
                      </Badge>
                    </div>
                  ))}
                </Card>
              </div>
              <div className="page-heading" style={{ marginTop: 25 }}>
                <div>
                  <h2>{farm.name}</h2>
                  <p className="subtle">
                    {farm.node} · battery {farm.battery}% · signal {farm.signal}{" "}
                    dBm · {farm.online ? "synthetic stream" : "stale readings"}
                  </p>
                </div>
                <button onClick={() => setModal("scenario")}>
                  Trigger demo event
                </button>
              </div>
              <div
                className="grid"
                style={{
                  gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))",
                }}
              >
                {Object.entries(metrics).map(([k, [name, unit]]) => (
                  <Card key={k} title={name}>
                    <div className="metric">
                      <strong>
                        {farm.values[k]}{" "}
                        <small style={{ fontSize: 13 }}>{unit}</small>
                      </strong>
                      <small>
                        {farm.online
                          ? "Simulated reading"
                          : "Last simulated reading — stale"}
                      </small>
                    </div>
                    <Spark
                      values={
                        farm.history.length
                          ? farm.history.map((v, i) =>
                              k === "ec"
                                ? v
                                : farm.values[k] + Math.sin(i) * 0.07,
                            )
                          : [1, 1]
                      }
                    />
                  </Card>
                ))}
              </div>
              <div className="notice" style={{ marginTop: 20 }}>
                Charts other than EC are illustrative waveform previews.
                Estimated TDS is not a chemical analysis. DO requires a
                dedicated sensor in a real installation. No oil identification
                is claimed.
              </div>
            </>
          )}
          {page === "alerts" && (
            <>
              <div className="notice">
                Demonstration incident rules, not farm operating limits.
                External notifications and authority submissions are not
                connected.
              </div>
              <Card title="Incident queue">
                {!state.alerts.length ? (
                  <Empty>
                    Trigger a scenario on a farm to create an incident.
                  </Empty>
                ) : (
                  state.alerts.map((a) => (
                    <div className="list-item" key={a.id}>
                      <div className="section-heading">
                        <div>
                          <h3>
                            {a.title} · {a.farm_name}
                          </h3>
                          <p className="subtle">
                            {new Date(a.created_at).toLocaleString()} ·
                            SIMULATED
                          </p>
                        </div>
                        <Badge tone={a.status === "resolved" ? "" : "warning"}>
                          {a.status}
                        </Badge>
                      </div>
                      <p>{a.guidance}</p>
                      {a.note && (
                        <p>
                          <b>Response:</b> {a.note}
                        </p>
                      )}
                      <div className="row">
                        <button
                          className="secondary"
                          onClick={() => {
                            setModal(a);
                            setNote(a.note || "");
                          }}
                        >
                          Record response
                        </button>
                        <Download data={a} name={"incident_" + a.id + ".json"}>
                          Export report
                        </Download>
                      </div>
                    </div>
                  ))
                )}
              </Card>
            </>
          )}
          {page === "plots" && (
            <>
              <div className="notice">
                Transparent planning calculator; not a trained prediction model.
                Inputs are assumptions. Fertilizer recommendations require
                soil/water tests and agronomist review.
              </div>
              <div className="page-heading">
                <h2>Plot register</h2>
                <button onClick={() => setModal("plot")}>+ Add plot</button>
              </div>
              <div className="grid">
                {state.plots.map((p) => (
                  <Card key={p.id} title={p.name}>
                    {p.photo && <img className="photo" src={p.photo} />}
                    <p>
                      {p.crop} · {p.length} × {p.width} m
                    </p>
                    <Stats
                      items={[
                        ["Area", estimate(p).area + " m²"],
                        ["Water", estimate(p).water_litres + " L/day"],
                      ]}
                    />
                    <p>
                      Illustrative labour: {estimate(p).workers} worker-days
                      <br />
                      Illustrative yield: {estimate(p).yield_kg} kg
                    </p>
                    <p className="subtle">
                      Water = area × ET₀ × Kc ÷ efficiency. Labour = area ÷
                      entered work rate. Yield = area × entered yield rate.
                      These are arithmetic scenarios, not validated forecasts.
                    </p>
                  </Card>
                ))}
              </div>
              {!state.plots.length && (
                <Empty>
                  Add dimensions, a crop and explicit assumptions to compare
                  planning scenarios.
                </Empty>
              )}
            </>
          )}
          {page === "livestock" && (
            <>
              <div className="notice">
                Care records and environmental observations only. Disease
                diagnosis and medication decisions require a veterinarian.
              </div>
              <div className="grid">
                <Card
                  title="Animal groups"
                  actions={
                    <button
                      onClick={() => {
                        setRecord({});
                        setModal("livestock");
                      }}
                    >
                      + Register
                    </button>
                  }
                >
                  {state.livestock.map((r) => (
                    <div className="list-item" key={r.id}>
                      <h3>{r.name}</h3>
                      <p>
                        {r.species} · {r.count} animals · {r.location}
                      </p>
                    </div>
                  ))}
                  {!state.livestock.length && (
                    <Empty>No groups registered.</Empty>
                  )}
                </Card>
                <Card
                  title="Care log"
                  actions={
                    <button
                      onClick={() => {
                        setRecord({});
                        setModal("care");
                      }}
                    >
                      + Record care
                    </button>
                  }
                >
                  {state.care.map((r) => (
                    <div className="list-item" key={r.id}>
                      <h3>{r.name}</h3>
                      <p>{r.notes}</p>
                      <p className="subtle">
                        Follow-up: {r.date} ·{" "}
                        {r.vet || "No veterinarian entered"}
                      </p>
                    </div>
                  ))}
                  {!state.care.length && (
                    <Empty>
                      Add an observation, veterinary instruction or follow-up.
                    </Empty>
                  )}
                </Card>
              </div>
            </>
          )}
          {page === "volunteers" && (
            <>
              <div className="grid">
                <Card
                  title="Volunteer register"
                  actions={
                    <button
                      onClick={() => {
                        setRecord({});
                        setModal("volunteers");
                      }}
                    >
                      + Register
                    </button>
                  }
                >
                  {state.volunteers.map((r) => (
                    <div className="list-item" key={r.id}>
                      <strong>{r.name}</strong>
                      <p>
                        {r.skills} · {r.area}
                      </p>
                    </div>
                  ))}
                  {!state.volunteers.length && (
                    <Empty>
                      Use fictional participant details in this demo.
                    </Empty>
                  )}
                </Card>
                <Card
                  title="Response tasks"
                  actions={
                    <button
                      onClick={() => {
                        setRecord({});
                        setModal("tasks");
                      }}
                    >
                      + Create task
                    </button>
                  }
                >
                  {state.tasks.map((r) => (
                    <div className="list-item" key={r.id}>
                      <Badge tone="warning">{r.status || "draft"}</Badge>
                      <h3>{r.name}</h3>
                      <p>{r.location}</p>
                    </div>
                  ))}
                </Card>
              </div>
              <div className="notice" style={{ marginTop: 20 }}>
                Task recording only; no messages are sent. Nearby-farm sharing
                requires consent and relevance checks. Hazardous contamination
                belongs with trained responders.
              </div>
            </>
          )}
          {page === "sources" && (
            <>
              <div className="grid">
                <Card title="Open-Meteo weather context">
                  <p>
                    Fetch current weather for the selected illustrative
                    location. This is separate from simulated sensor readings.
                  </p>
                  <button
                    onClick={async () => {
                      try {
                        let r = await fetch(
                          `https://api.open-meteo.com/v1/forecast?latitude=${farm.lat}&longitude=${farm.lon}&current=temperature_2m,wind_speed_10m&daily=et0_fao_evapotranspiration&timezone=Asia%2FDubai`,
                        );
                        if (!r.ok) throw Error("Weather service unavailable");
                        setWeather(await r.json());
                      } catch (e) {
                        setError(e.message);
                      }
                    }}
                  >
                    Fetch weather
                  </button>
                  {weather && (
                    <p>
                      Air: {weather.current.temperature_2m} °C
                      <br />
                      Wind: {weather.current.wind_speed_10m} km/h
                      <br />
                      Forecast ET₀:{" "}
                      {weather.daily.et0_fao_evapotranspiration[0]} mm/day
                      <br />
                      <small>
                        Model data from Open-Meteo; not local sensor
                        measurements.
                      </small>
                    </p>
                  )}
                </Card>
                <Card title="Government and marine sources">
                  {["NCM", "MOCCAE", "NCEMA", "Marine observations"].map(
                    (n) => (
                      <div className="farm-row" key={n}>
                        <strong>{n}</strong>
                        <Badge tone="warning">NOT CONNECTED</Badge>
                      </div>
                    ),
                  )}
                  <p>
                    Credentials, endpoint access and validation are required
                    before operational use.
                  </p>
                </Card>
              </div>
            </>
          )}
          {page === "settings" && (
            <div className="grid">
              <Card title="Recording controls">
                <p>
                  Scenario changes affect synthetic values only. Sensors placed
                  in water or soil are not read by this application.
                </p>
                <Field label="Station">
                  <select
                    value={selected}
                    onChange={(e) => setSelected(e.target.value)}
                  >
                    {state.farms.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="row">
                  {Object.entries(scenarios).map(([id, name]) => (
                    <button
                      key={id}
                      className="secondary"
                      onClick={() =>
                        act("scenario", { id: selected, type: id })
                      }
                    >
                      {name}
                    </button>
                  ))}
                </div>
                <p />
                <button onClick={() => setPaused(!paused)}>
                  {paused ? "Resume" : "Pause"} automatic refresh
                </button>
              </Card>
              <Card title="Storage and reset">
                <p>
                  {pi_mode
                    ? "Readings and records are stored in the Python gateway SQLite database."
                    : "Records live only in this browser. The Cloudflare Pages version has no backend or cross-device sharing."}
                </p>
                <p>
                  admin/admin is a presentation gate, not production
                  authentication.
                </p>
                <button
                  className="danger"
                  onClick={() => {
                    if (confirm("Delete demo records and reset all stations?"))
                      act("reset");
                  }}
                >
                  Reset demonstration
                </button>
              </Card>
            </div>
          )}
        </div>
      </main>
      {toast && <div className="toast">{toast}</div>}
      {modal === "scenario" && (
        <Modal title={"Scenario · " + farm.name} onClose={() => setModal(null)}>
          <div className="notice">
            The selected event produces simulated readings and an incident.
          </div>
          <div className="stack">
            {Object.entries(scenarios).map(([id, name]) => (
              <button
                key={id}
                className="secondary"
                onClick={async () => {
                  if (await act("scenario", { id: selected, type: id })) {
                    setModal(null);
                    notify("Synthetic scenario applied");
                  }
                }}
              >
                {name}
              </button>
            ))}
          </div>
        </Modal>
      )}
      {modal && typeof modal === "object" && (
        <Modal title="Record incident response" onClose={() => setModal(null)}>
          <p>{modal.guidance}</p>
          <Field label="Observation / action">
            <textarea value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <div className="row">
            {["acknowledged", "investigating", "resolved"].map((status) => (
              <button
                key={status}
                onClick={async () => {
                  if (status === "resolved" && !note.trim()) {
                    setError("Add a response note before resolving.");
                    return;
                  }
                  if (await act("alert", { id: modal.id, status, note })) {
                    setModal(null);
                    notify("Response recorded");
                  }
                }}
              >
                {status}
              </button>
            ))}
          </div>
        </Modal>
      )}
      {modal === "plot" && (
        <Modal title="Add a farm plot" onClose={() => setModal(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveRecord("plots", plot);
            }}
          >
            <Field
              label="Plot name"
              required
              value={plot.name}
              onChange={(e) => setPlot({ ...plot, name: e.target.value })}
            />
            <Field
              label="Crop"
              value={plot.crop}
              onChange={(e) => setPlot({ ...plot, crop: e.target.value })}
            />
            <div className="grid">
              {[
                ["length", "Length (m)", 1],
                ["width", "Width (m)", 1],
                ["eto", "Assumed ET₀ (mm/day)", 0.1],
                ["kc", "Assumed crop coefficient", 0.01],
                ["efficiency", "Irrigation efficiency (%)", 1],
                ["work_rate", "Area per worker-day (m²)", 1],
                ["yield_rate", "Assumed yield (kg/m²)", 0.01],
              ].map(([k, label, min]) => (
                <Field
                  key={k}
                  label={label}
                  type="number"
                  min={min}
                  max={k === "efficiency" ? 100 : undefined}
                  step="any"
                  required
                  value={plot[k]}
                  onChange={(e) => setPlot({ ...plot, [k]: e.target.value })}
                />
              ))}
            </div>
            <Field label="Plot photo (under 250 KB)">
              <FileInput onValue={(photo) => setPlot({ ...plot, photo })} />
            </Field>
            <button>Save plot</button>
          </form>
        </Modal>
      )}
      {["livestock", "care", "volunteers", "tasks"].includes(modal) && (
        <Modal title={"Add " + modal} onClose={() => setModal(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveRecord(modal, record);
            }}
          >
            {(modal === "livestock"
              ? [
                  ["name", "Group name"],
                  ["species", "Species"],
                  ["count", "Animal count"],
                  ["location", "Location"],
                ]
              : modal === "care"
                ? [
                    ["name", "Animal / group"],
                    ["notes", "Observation or vet instruction"],
                    ["vet", "Veterinarian reference"],
                    ["date", "Follow-up date"],
                  ]
                : modal === "volunteers"
                  ? [
                      ["name", "Demo alias"],
                      ["skills", "Interests / skills"],
                      ["area", "Area"],
                    ]
                  : [
                      ["name", "Task"],
                      ["location", "Location"],
                      ["status", "Status"],
                    ]
            ).map(([k, label]) => (
              <Field
                key={k}
                label={label}
                required={k !== "vet"}
                type={k === "date" ? "date" : k === "count" ? "number" : "text"}
                min={k === "count" ? 1 : undefined}
                value={record[k] || ""}
                onChange={(e) => setRecord({ ...record, [k]: e.target.value })}
              />
            ))}
            <button>Save record</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
