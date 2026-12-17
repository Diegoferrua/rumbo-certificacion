import { cleanName, key, hash, save, send, body, playerOf } from "./_store.js";

// POST {name, token} -> claims the name for this device, or resumes it if the token matches.
export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Método no permitido" });
  const b = await body(req);
  const name = cleanName(b.name), token = String(b.token || "");
  if (!name) return send(res, 400, { error: "Usa de 3 a 12 letras, números, _ o -." });
  if (token.length < 16) return send(res, 400, { error: "Token inválido." });
  try {
    const p = await playerOf(name, token);
    if (p.exists && !p.ok) return send(res, 409, { error: "Ese nombre ya está en uso. Elige otro." });
    if (!p.exists) await save(`players/${key(name)}/${hash(token)}.json`, { name, created: Date.now() });
    return send(res, 200, { name, created: !p.exists });
  } catch (e) { return send(res, 500, { error: "No se pudo guardar. Intenta de nuevo." }); }
}
