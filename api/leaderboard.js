import { key, listAll, send } from "./_store.js";
import { EXAM_MODES, points, scaledScore } from "./score.js";

const safeDecode = s => { try { return decodeURIComponent(s); } catch { return s; } };

// Transparent arcade CPU reference rivals per (cert, mode), auto-retired as real players join.
// Top 3 rivals exceed 720 scaled (+500 award bonus); 4th sits just under 720; 5th sits at 60%.
const CPU_RIVALS = {
  assoc: {
    half: [
      ["DiegoRey", 29, 1740, 2],
      ["#theboss#", 27, 1980, 2],
      ["SuperGirl", 25, 2220, 1],
      ["PixelNinja", 23, 2520, 1],
      ["RetroDev", 21, 2760, 1]
    ],
    full: [
      ["DiegoRey", 58, 3600, 2],
      ["#theboss#", 54, 4140, 2],
      ["SuperGirl", 50, 4680, 1],
      ["PixelNinja", 46, 5160, 1],
      ["RetroDev", 42, 5580, 1]
    ]
  },
  arch: {
    half: [
      ["DiegoRey", 25, 1740, 2],
      ["#theboss#", 23, 2040, 2],
      ["SuperGirl", 22, 2340, 1],
      ["PixelNinja", 20, 2580, 1],
      ["RetroDev", 18, 2820, 1]
    ],
    full: [
      ["DiegoRey", 49, 3660, 2],
      ["#theboss#", 46, 4200, 2],
      ["SuperGirl", 43, 4740, 1],
      ["PixelNinja", 40, 5220, 1],
      ["RetroDev", 36, 5640, 1]
    ]
  },
  dev: {
    half: [
      ["DiegoRey", 29, 1800, 2],
      ["#theboss#", 27, 2040, 2],
      ["SuperGirl", 25, 2280, 1],
      ["PixelNinja", 23, 2580, 1],
      ["RetroDev", 21, 2820, 1]
    ],
    full: [
      ["DiegoRey", 57, 3720, 2],
      ["#theboss#", 53, 4260, 2],
      ["SuperGirl", 50, 4800, 1],
      ["PixelNinja", 46, 5280, 1],
      ["RetroDev", 42, 5700, 1]
    ]
  }
};

// GET ?cert=assoc|arch|dev&mode=half|full -> best attempt per player, plus attempts count and recent games.
export default async function handler(req, res) {
  const q = new URL(req.url, "http://x").searchParams;
  const rawCert = q.get("cert");
  const cert = rawCert === "arch" || rawCert === "dev" ? rawCert : "assoc";
  const mode = q.get("mode") === "full" ? "full" : "half";
  const [n, min] = EXAM_MODES[cert][mode];
  try {
    const blobs = await listAll(`scores/${cert}/${mode}/`);
    const per = {}, latestTs = {}, games = [];
    for (const b of blobs) {
      const m = b.pathname.match(/^scores\/\w+\/(?:half|full)\/([^/]+)\/(\d+)-(\d+)-(\d+)-(\d+)-(\w+)-(\d+)(?:-(.+))?\.json$/);
      if (!m) continue;
      const playerKey = safeDecode(m[1]);
      const displayName = m[8] ? safeDecode(m[8]) : playerKey;
      const ok = +m[4], totalN = +m[5];
      const scaled = scaledScore(ok, totalN);
      const g = {
        key: playerKey,
        name: displayName,
        points: +m[2],
        ts: +m[3],
        ok,
        n: totalN,
        mode: m[6],
        secs: +m[7],
        scaled,
        passed: scaled >= 720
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
      .filter(([name]) => !per[key(name)])
      .slice(0, slots)
      .map(([name, ok, secs, attempts]) => {
        const k = key(name);
        const scaled = scaledScore(ok, n);
        return {
          key: k,
          name,
          attempts,
          cpu: true,
          best: {
            key: k,
            name,
            points: points(ok, n, secs, min),
            ts: 0,
            ok,
            n,
            mode,
            secs,
            scaled,
            passed: scaled >= 720
          }
        };
      });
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
