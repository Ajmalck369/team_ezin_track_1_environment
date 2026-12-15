import seed from "./seed.json";
import { tick, scenario } from "./model";
const key = "water_sentinel_demo_v1";
export const pi_mode =
  import.meta.env.VITE_PI_MODE === "true" || location.port === "8080";
export function initial() {
  try {
    return JSON.parse(localStorage.getItem(key)) || structuredClone(seed);
  } catch {
    return structuredClone(seed);
  }
}
export async function request(action, payload = {}) {
  if (pi_mode) {
    let r = await fetch("/api/" + action, {
      method: action === "state" ? "GET" : "POST",
      headers: { "Content-Type": "application/json" },
      ...(action === "state" ? {} : { body: JSON.stringify(payload) }),
    });
    let b = await r.json();
    if (!r.ok) throw Error(b.error || "Gateway unavailable");
    return b;
  }
  let s = initial();
  if (action === "state") s = tick(s);
  if (action === "scenario") s = scenario(s, payload.id, payload.type);
  if (action === "alert") {
    let a = s.alerts.find((a) => a.id === payload.id);
    if (a)
      Object.assign(a, {
        status: payload.status,
        note: payload.note,
        updated_at: new Date().toISOString(),
      });
  }
  if (action === "record") {
    if (
      !["plots", "livestock", "volunteers", "care", "tasks"].includes(
        payload.collection,
      )
    )
      throw Error("Invalid collection");
    s[payload.collection].push({
      ...payload.record,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    });
  }
  if (action === "reset") s = structuredClone(seed);
  localStorage.setItem(key, JSON.stringify(s));
  return s;
}
