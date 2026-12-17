import { listAll, send } from "./_store.js";

// GET ?cert=assoc|arch&mode=half|full -> best attempt per player, plus attempts count and recent games.
export default async function handler(req, res) {
  const q = new URL(req.url, "http://x").searchParams;
  const cert = q.get("cert") === "arch" ? "arch" : "assoc", mode = q.get("mode") === "full" ? "full" : "half";
  try {
    const blobs = await listAll(`scores/${cert}/`);
    const per = {}, games = [];
    for (const b of blobs) {
      const m = b.pathname.match(/^scores\/\w+\/([^/]+)\/(\d+)-(\d+)-(\d+)-(\d+)-(\w+)-(\d+)\.json$/);
      if (!m) continue;
      const g = { name: decodeURIComponent(m[1]), points: +m[2], ts: +m[3], ok: +m[4], n: +m[5], mode: m[6], secs: +m[7] };
      if (g.mode !== mode) continue;
      games.push(g);
      const p = per[g.name] || (per[g.name] = { name: g.name, attempts: 0, best: null });
      p.attempts++;
      if (!p.best || g.points > p.best.points) p.best = g;
    }
    const board = Object.values(per).sort((a, b) => b.best.points - a.best.points || a.best.ts - b.best.ts);
    games.sort((a, b) => b.ts - a.ts);
    return send(res, 200, { cert, mode, board, recent: games.slice(0, 8), players: board.length, total: games.length });
  } catch (e) { return send(res, 500, { error: "No se pudo leer el ranking." }); }
}
