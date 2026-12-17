import { cleanName, key, save, send, body, playerOf } from "./_store.js";

const CERTS = { assoc: 1, arch: 1 }, MODES = { half: [30, 60], full: [60, 120] };

// Arcade points: 100 per correct answer, plus a time bonus (1 point per 6 s left)
// that only counts when the attempt reaches 60 %.
export function points(ok, n, secs, min) {
  const left = Math.max(0, min * 60 - secs);
  return ok * 100 + (ok / n >= 0.6 ? Math.round(left / 6) : 0);
}

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Método no permitido" });
  let b;
  try {
    b = await body(req);
  } catch (e) {
    if (e?.status === 413) return send(res, 413, { error: "Solicitud demasiado grande." });
    console.error("[api/score] body error:", e);
    return send(res, 400, { error: "Solicitud inválida." });
  }
  const name = cleanName(b.name), token = String(b.token || "");
  const cert = String(b.cert), mode = String(b.mode), ok = Math.floor(+b.ok), secs = Math.floor(+b.secs);
  if (!name || !CERTS[cert] || !MODES[mode]) return send(res, 400, { error: "Datos inválidos." });
  const [n, min] = MODES[mode];
  if (!(ok >= 0 && ok <= n) || !(secs >= n * 3 && secs <= min * 60 + 120))
    return send(res, 400, { error: "Intento no válido para el ranking." });
  try {
    const p = await playerOf(name, token);
    if (!p.exists || !p.ok) return send(res, 403, { error: "Inicia sesión con tu nombre en este dispositivo." });
    const pts = points(ok, n, secs, min), ts = Date.now(), k = key(name);
    await save(
      `scores/${cert}/${mode}/${k}/${String(pts).padStart(6, "0")}-${ts}-${ok}-${n}-${mode}-${secs}-${encodeURIComponent(name)}.json`,
      { name, key: k }
    );
    return send(res, 200, { points: pts, key: k, name });
  } catch (e) {
    console.error("[api/score] error:", e);
    return send(res, 500, { error: "No se pudo guardar el puntaje." });
  }
}
