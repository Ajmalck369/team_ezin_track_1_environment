export const metrics = {
  temperature: ["Temperature", "°C"],
  ph: ["pH", "pH"],
  ec: ["Conductivity", "mS/cm"],
  tds: ["Estimated TDS", "mg/L"],
  turbidity: ["Turbidity", "NTU"],
  orp: ["ORP", "mV"],
  oxygen: ["Dissolved oxygen", "mg/L"],
  soil_moisture: ["Soil moisture", "%"],
};
export const scenarios = {
  normal: "Normal baseline",
  salt: "Salt / EC rise",
  turbidity: "Cloudiness event",
  ph: "pH excursion",
  dry: "Dry soil",
  oxygen: "Low oxygen",
  heat: "Heat stress",
  offline: "Device offline",
};
export const scenario_values = {
  normal: {},
  salt: { ec: 6.8, tds: 4352 },
  turbidity: { turbidity: 48 },
  ph: { ph: 9.4 },
  dry: { soil_moisture: 12 },
  oxygen: { oxygen: 2.4 },
  heat: { temperature: 39 },
  offline: {},
};
export const guidance = {
  salt: "Inspect the conductivity probe and repeat a sample with a reference instrument. Review the water source with the farm supervisor.",
  turbidity:
    "Inspect the probe for bubbles or fouling. Collect a reference sample. Cloudiness does not establish oil contamination.",
  ph: "Check calibration and repeat the pH measurement. Ask an agronomist to assess suitability before changing treatment.",
  dry: "Inspect soil readings and irrigation delivery. Review the plot-specific schedule; do not assume a universal water requirement.",
  oxygen:
    "Repeat using a dedicated dissolved-oxygen probe. Escalate to a qualified operator if confirmed.",
  heat: "Inspect shade, ventilation and water access. Refer animal health concerns to a veterinarian.",
  offline:
    "Check node power and connectivity. Values are stale; reconnect before interpreting them.",
};
export function tick(state) {
  let now = new Date().toISOString();
  return {
    ...state,
    updated_at: now,
    farms: state.farms.map((f) => {
      if (f.scenario === "offline") return { ...f, online: false };
      let v = {
        temperature: 28.4,
        ph: 7.2,
        ec: 2.1,
        tds: 1344,
        turbidity: 2.3,
        orp: 280,
        oxygen: 6.5,
        soil_moisture: 37,
        ...scenario_values[f.scenario],
      };
      Object.keys(v).forEach(
        (k) =>
          (v[k] = +(
            v[k] +
            (Math.random() - 0.5) * (k === "tds" ? 12 : k === "orp" ? 3 : 0.08)
          ).toFixed(2)),
      );
      return {
        ...f,
        online: true,
        values: v,
        history: [...f.history.slice(-29), v.ec],
        last_seen: now,
      };
    }),
  };
}
export function scenario(state, id, type) {
  if (!scenarios[type]) throw Error("Unknown scenario");
  let s = structuredClone(state),
    f = s.farms.find((x) => x.id === id);
  f.scenario = type;
  if (
    type !== "normal" &&
    !s.alerts.some(
      (a) => a.farm_id === id && a.type === type && a.status !== "resolved",
    )
  )
    s.alerts.unshift({
      id: crypto.randomUUID(),
      farm_id: id,
      farm_name: f.name,
      type,
      title: scenarios[type],
      guidance: guidance[type],
      status: "new",
      source: "SIMULATED",
      created_at: new Date().toISOString(),
      note: "",
    });
  return tick(s);
}
export function estimate(plot) {
  let area = +plot.length * +plot.width;
  let daily = (area * +plot.eto * +plot.kc) / (+plot.efficiency / 100);
  return {
    area,
    water_litres: Math.round(daily),
    workers: Math.ceil(area / +plot.work_rate),
    yield_kg: Math.round(area * +plot.yield_rate),
  };
}
