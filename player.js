// Shared player session: a name plus a random device token kept in this browser.
window.Player = (() => {
  const K = "rumbo_player";
  const key = n => String(n || "").trim().toUpperCase().replace(/\s+/g, "_").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/Ñ/g, "N").replace(/#/g, "H");
  const get = () => { try { return JSON.parse(localStorage.getItem(K)); } catch { return null; } };
  const token = () => {
    let t = null; try { t = localStorage.getItem("rumbo_token"); } catch {}
    if (!t) {
      const a = new Uint8Array(16);
      crypto.getRandomValues(a);
      t = [...a].map(x => x.toString(16).padStart(2, "0")).join("");
      try { localStorage.setItem("rumbo_token", t); } catch {}
    }
    return t;
  };
  async function login(name) {
    const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, token: token() }) });
    const j = await r.json().catch(() => ({ error: "Sin conexión." }));
    if (!r.ok) throw new Error(j.error || "Error");
    try { localStorage.setItem(K, JSON.stringify({ name: j.name })); } catch {}
    return j;
  }
  function logout() { try { localStorage.removeItem(K); } catch {} }
  async function submit(s) {
    const p = get(); if (!p) return { skipped: true };
    const r = await fetch("/api/score", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...s, name: p.name, token: token() }) });
    const j = await r.json().catch(() => ({ error: "Sin conexión." }));
    if (!r.ok) throw new Error(j.error || "Error");
    return j;
  }
  async function board(cert, mode) {
    const r = await fetch("/api/leaderboard?cert=" + encodeURIComponent(cert) + "&mode=" + encodeURIComponent(mode || "half"), { cache: "no-store" });
    if (!r.ok) throw new Error("ranking");
    return r.json();
  }
  return { get, key, login, logout, submit, board };
})();
