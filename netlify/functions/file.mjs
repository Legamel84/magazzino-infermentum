import { getStore } from "@netlify/blobs";

const MAX = 5.5 * 1024 * 1024;
const OK_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export default async (req) => {
  const store = getStore({ name: "documenti", consistency: "strong" });
  const url = new URL(req.url);

  if (req.method === "GET") {
    const id = (url.searchParams.get("id") || "").replace(/[^a-z0-9]/gi, "");
    if (!id) return json({ error: "id" }, 400);
    const r = await store.getWithMetadata(id, { type: "arrayBuffer" });
    if (!r || !r.data) return json({ error: "non trovato" }, 404);
    const type = OK_TYPES.includes(r.metadata?.type) ? r.metadata.type : "application/octet-stream";
    const name = String(r.metadata?.name || id).replace(/[^\w.\-]+/g, "_");
    return new Response(r.data, { headers: { "content-type": type, "content-disposition": `inline; filename="${name}"`, "cache-control": "private, max-age=3600", "x-content-type-options": "nosniff" } });
  }

  if (req.method === "POST") {
    const type = (req.headers.get("content-type") || "").split(";")[0].trim();
    if (!OK_TYPES.includes(type)) return json({ error: "formato non supportato" }, 415);
    const buf = await req.arrayBuffer();
    if (!buf.byteLength) return json({ error: "vuoto" }, 400);
    if (buf.byteLength > MAX) return json({ error: "file troppo grande" }, 413);
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const name = (url.searchParams.get("name") || id).slice(0, 120);
    await store.set(id, buf, { metadata: { name, type } });
    return json({ ok: true, id });
  }
  return json({ error: "method" }, 405);
};

export const config = { path: "/api/file" };
