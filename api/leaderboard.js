import { listAll, send } from "./_store.js";

const safeDecode = s => { try { return decodeURIComponent(s); } catch { return s; } };

// GET ?cert=assoc|arch&mode=half|full -> best attempt per player, plus attempts count and recent games.
export default async function handler(req, res) {
  const q = new URL(req.url, "http://x").searchParams;
  const cert = q.get("cert") === "arch" ? "arch" : "assoc";
  const mode = q.get("mode") === "full" ? "full" : "half";
  try {
    const blobs = await listAll(`scores/${cert}/${mode}/`);
    const per = {}, latestTs = {}, games = [];
    for (const b of blobs) {
      const m = b.pathname.match(/^scores\/\w+\/(?:half|full)\/([^/]+)\/(\d+)-(\d+)-(\d+)-(\d+)-(\w+)-(\d+)(?:-(.+))?\.json$/);
      if (!m) continue;
      const playerKey = safeDecode(m[1]);
      const displayName = m[8] ? safeDecode(m[8]) : playerKey;
      const g = {
        key: playerKey,
        name: displayName,
        points: +m[2],
        ts: +m[3],
        ok: +m[4],
        n: +m[5],
        mode: m[6],
        secs: +m[7]
      };
      if (g.mode !== mode) continue;
      games.push(g);
      const p = per[playerKey] || (per[playerKey] = { key: playerKey, name: displayName, attempts: 0, best: null });
      p.attempts++;
      if (!latestTs[playerKey] || g.ts >= latestTs[playerKey]) {
        latestTs[playerKey] = g.ts;
        p.name = displayName;
      }
      if (!p.best || g.points > p.best.points || (g.points === p.best.points && g.ts < p.best.ts)) {
        p.best = g;
      }
    }
    const board = Object.values(per).sort((a, b) => b.best.points - a.best.points || a.best.ts - b.best.ts);
    games.sort((a, b) => b.ts - a.ts);
    return send(res, 200, { cert, mode, board, recent: games.slice(0, 8), players: board.length, total: games.length });
  } catch (e) {
    console.error("[api/leaderboard] error:", e);
    return send(res, 500, { error: "No se pudo leer el ranking." });
  }
}
