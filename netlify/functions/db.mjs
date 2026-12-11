import { getStore } from "@netlify/blobs";

const COLS = ["materials", "products", "orders", "moves", "plan", "prod", "config"];
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export default async (req) => {
  const store = getStore({ name: "magazzino", consistency: "strong" });
  if (req.method === "GET") {
    const out = {};
    for (const c of COLS) out[c] = (await store.get(c, { type: "json" })) || {};
    return json({ collections: out });
  }
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let b;
  try { b = await req.json(); } catch { return json({ error: "json" }, 400); }

  if (b.op === "import") {
    const cols = b.collections || {};
    for (const c of COLS) {
      if (!cols[c] || typeof cols[c] !== "object") continue;
      const cur = (await store.get(c, { type: "json" })) || {};
      await store.setJSON(c, { ...cur, ...cols[c] });
    }
    return json({ ok: true });
  }

  const path = String(b.path || "");
  const i = path.indexOf("/");
  const c = path.slice(0, i), id = path.slice(i + 1);
  if (i < 1 || !id || !COLS.includes(c)) return json({ error: "path" }, 400);
  const cur = (await store.get(c, { type: "json" })) || {};
  if (b.op === "set") cur[id] = b.data || {};
  else if (b.op === "update") cur[id] = { ...(cur[id] || {}), ...(b.data || {}) };
  else if (b.op === "delete") delete cur[id];
  else return json({ error: "op" }, 400);
  await store.setJSON(c, cur);
  return json({ ok: true });
};

export const config = { path: "/api/db" };
