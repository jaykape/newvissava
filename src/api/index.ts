// One function for every call: api<Type>(path, method, body).
// Until the backend exists, answers come from dummyData.ts.
import { dummy } from "./dummyData";

const USE_DUMMY = false; // true: use dummyData.ts instead of the FastAPI backend in ../backend

export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  if (USE_DUMMY) {
    await new Promise((resolve) => setTimeout(resolve, 200)); // pretend network delay
    // "/customers/4/prices?date=…" becomes the key "GET /customers/:id/prices", with ids [4]
    const [route, search = ""] = path.split("?");
    const ids = (route.match(/\d+/g) ?? []).map(Number);
    const key = `${method} ${route.replace(/\d+/g, ":id")}`;
    const handler = dummy[key];
    if (!handler) throw new Error(`no dummy data for ${key}`);
    return structuredClone(handler(structuredClone(body), ids, new URLSearchParams(search))) as T;
  }

  const res = await fetch("/api" + path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = res.status === 204 ? null : await res.json();
  // FastAPI errors look like { detail: "..." }; the pages show detail as is.
  if (!res.ok) throw new Error(typeof data?.detail === "string" ? data.detail : `HTTP ${res.status}`);
  return data as T;
}
