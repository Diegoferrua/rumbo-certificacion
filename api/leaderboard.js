import { listAll, send } from "./_store.js";
import { points } from "./score.js";

const safeDecode = s => { try { return decodeURIComponent(s); } catch { return s; } };

const MODES = { half: [30, 60], full: [60, 120] };

// Transparent arcade CPU reference rivals per (cert, mode), auto-retired as real players join.
const CPU_RIVALS = {
  assoc: {
    half: [
      ["OPUS_CPU", 25, 1680, 2],
      ["SONNET_CPU", 23, 1920, 2],
      ["HAIKU_CPU", 21, 2160, 1],
      ["TOKEN_CPU", 19, 2460, 1],
      ["PROMPT_CPU", 18, 2700, 1]
    ],
    full: [
      ["OPUS_CPU", 49, 3540, 2],
      ["SONNET_CPU", 45, 4020, 2],
      ["HAIKU_CPU", 42, 4500, 1],
      ["TOKEN_CPU", 39, 5100, 1],
      ["PROMPT_CPU", 36, 5520, 1]
    ]
  },
  arch: {
    half: [
      ["OPUS_CPU", 24, 1860, 2],
      ["SONNET_CPU", 22, 2100, 2],
      ["HAIKU_CPU", 20, 2340, 1],
      ["TOKEN_CPU", 19, 2580, 1],
      ["PROMPT_CPU", 18, 2820, 1]
    ],
    full: [
      ["OPUS_CPU", 48, 3900, 2],
      ["SONNET_CPU", 44, 4380, 2],
      ["HAIKU_CPU", 41, 4860, 1],
      ["TOKEN_CPU", 38, 5340, 1],
      ["PROMPT_CPU", 36, 5760, 1]
    ]
  }
};

// GET ?cert=assoc|arch&mode=half|full -> best attempt per player, plus attempts count and recent games.
export default async function handler(req, res) {
  const q = new URL(req.url, "http://x").searchParams;
  const cert = q.get("cert") === "arch" ? "arch" : "assoc";
  const mode = q.get("mode") === "full" ? "full" : "half";
  const [n, min] = MODES[mode];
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
      const p = per[playerKey] || (per[playerKey] = { key: playerKey, name: displayName, attempts: 0, cpu: false, best: null });
      p.attempts++;
      if (!latestTs[playerKey] || g.ts >= latestTs[playerKey]) {
        latestTs[playerKey] = g.ts;
        p.name = displayName;
      }
      if (!p.best || g.points > p.best.points || (g.points === p.best.points && g.ts < p.best.ts)) {
        p.best = g;
      }
    }
    const humanBoard = Object.values(per);
    const slots = Math.max(0, 5 - humanBoard.length);
    const activeCpu = (CPU_RIVALS[cert]?.[mode] || [])
      .filter(([name]) => !per[name])
      .slice(0, slots)
      .map(([name, ok, secs, attempts]) => ({
        key: name,
        name,
        attempts,
        cpu: true,
        best: {
          key: name,
          name,
          points: points(ok, n, secs, min),
          ts: 0,
          ok,
          n,
          mode,
          secs
        }
      }));
    const board = humanBoard
      .concat(activeCpu)
      .sort((a, b) => b.best.points - a.best.points || (a.cpu ? 1 : 0) - (b.cpu ? 1 : 0) || a.best.ts - b.best.ts);
    games.sort((a, b) => b.ts - a.ts);
    return send(res, 200, {
      cert,
      mode,
      board,
      recent: games.slice(0, 8),
      players: humanBoard.length,
      cpuCount: activeCpu.length,
      total: games.length
    });
  } catch (e) {
    console.error("[api/leaderboard] error:", e);
    return send(res, 500, { error: "No se pudo leer el ranking." });
  }
}
