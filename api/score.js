import { cleanName, key, save, send, body, playerOf } from "./_store.js";

// Official Dec 7, 2026 exam counts per certification:
// Associate & Developer: 70 total (60 scored + 10 unscored) / 35 half; Architect: 60 / 30.
export const EXAM_MODES = {
  assoc: { half: [35, 60], full: [70, 120] },
  dev: { half: [35, 60], full: [70, 120] },
  arch: { half: [30, 60], full: [60, 120] }
};

// Reference 100-1000 scaled score (passing threshold = 720).
export function scaledScore(ok, n) {
  if (!(n > 0)) return 100;
  return Math.min(1000, Math.max(100, Math.round(100 + 900 * (ok / n))));
}

// Arcade points: 100 per correct answer, time bonus (1 pt per 6 s left when >= 60 %),
// plus a special +500 pt bonus when scaledScore >= 720.
export function points(ok, n, secs, min) {
  const left = Math.max(0, min * 60 - secs);
  const timeBonus = ok / n >= 0.6 ? Math.round(left / 6) : 0;
  const passBonus = scaledScore(ok, n) >= 720 ? 500 : 0;
  return ok * 100 + timeBonus + passBonus;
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
  const spec = EXAM_MODES[cert]?.[mode];
  if (!name || !spec) return send(res, 400, { error: "Datos inválidos." });
  const [n, min] = spec;
  if (!(ok >= 0 && ok <= n) || !(secs >= n * 3 && secs <= min * 60 + 120))
    return send(res, 400, { error: "Intento no válido para el ranking." });
  try {
    const p = await playerOf(name, token);
    if (!p.exists || !p.ok) return send(res, 403, { error: "Inicia sesión con tu nombre en este dispositivo." });
    const pts = points(ok, n, secs, min), scaled = scaledScore(ok, n), passed = scaled >= 720, ts = Date.now(), k = key(name);
    await save(
      `scores/${cert}/${mode}/${k}/${String(pts).padStart(6, "0")}-${ts}-${ok}-${n}-${mode}-${secs}-${encodeURIComponent(name)}.json`,
      { name, key: k, scaled, passed }
    );
    return send(res, 200, { points: pts, scaled, passed, key: k, name });
  } catch (e) {
    console.error("[api/score] error:", e);
    return send(res, 500, { error: "No se pudo guardar el puntaje." });
  }
}
