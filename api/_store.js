// Storage on Vercel Blob. Everything we need to rank lives in the pathname,
// so the leaderboard only needs list() (never a cached blob read).
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const MAX_BODY_BYTES = 16 * 1024;

async function blob() { return await import("@vercel/blob"); }

export async function listAll(prefix) {
  const local = process.env.LOCAL_STORE; // set only for local testing
  if (local) {
    const out = [];
    const walk = d => {
      if (!fs.existsSync(d)) return;
      for (const f of fs.readdirSync(d)) {
        const p = path.join(d, f);
        fs.statSync(p).isDirectory() ? walk(p) : out.push({ pathname: path.relative(local, p).split(path.sep).join("/") });
      }
    };
    walk(path.join(local, prefix.split("/").slice(0, -1).join("/")));
    return out.filter(b => b.pathname.startsWith(prefix));
  }
  const { list } = await blob();
  let cursor, all = [];
  do {
    const r = await list({ prefix, cursor, limit: 1000 });
    all = all.concat(r.blobs);
    cursor = r.hasMore ? r.cursor : null;
  } while (cursor);
  return all;
}

export async function save(pathname, data) {
  const local = process.env.LOCAL_STORE;
  if (local) {
    const p = path.join(local, pathname);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, JSON.stringify(data));
    return;
  }
  const { put } = await blob();
  await put(pathname, JSON.stringify(data), { access: "public", addRandomSuffix: false, contentType: "application/json" });
}

export const hash = t => crypto.createHash("sha256").update("rumbo:" + t).digest("hex").slice(0, 24);

// Arcade names: 3-12 characters, letters (with Ñ and accents), digits, #, _ and -
export function cleanName(raw) {
  const n = String(raw || "").trim().toUpperCase().replace(/\s+/g, "_");
  return /^[A-Z0-9ÑÁÉÍÓÚÜ#_-]{3,12}$/.test(n) ? n : null;
}

export const key = n => encodeURIComponent(
  String(n || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/Ñ/g, "N")
    .replace(/#/g, "H")
);

function tooLarge() {
  const err = new Error("Payload too large");
  err.status = 413;
  return err;
}

export async function body(req) {
  if (req.body && typeof req.body === "object") {
    if (Buffer.byteLength(JSON.stringify(req.body)) > MAX_BODY_BYTES) throw tooLarge();
    return req.body;
  }
  if (typeof req.body === "string") {
    if (Buffer.byteLength(req.body) > MAX_BODY_BYTES) throw tooLarge();
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  const chunks = [];
  let total = 0;
  for await (const c of req) {
    const buf = Buffer.isBuffer(c) ? c : Buffer.from(c);
    total += buf.length;
    if (total > MAX_BODY_BYTES) throw tooLarge();
    chunks.push(buf);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString() || "{}"); } catch { return {}; }
}

export function send(res, code, obj) {
  res.statusCode = code;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(obj));
}

export async function playerOf(name, token) {
  const k = key(name), found = await listAll(`players/${k}/`);
  if (!found.length) return { exists: false };
  const ok = found.some(b => b.pathname.endsWith(`/${hash(token)}.json`));
  return { exists: true, ok };
}
