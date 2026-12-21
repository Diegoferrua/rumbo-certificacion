(function () {
  const DARK_THEME_COLOR = "#0f1726";
  const LIGHT_THEME_COLOR = "#FAF9F5";

  // Keep browser chrome theme-color aligned with active Dark/Light theme.
  function syncThemeColor() {
    const light = document.documentElement.dataset.theme === "light";
    const color = light ? LIGHT_THEME_COLOR : DARK_THEME_COLOR;
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", color);
  }

  syncThemeColor();
  new MutationObserver(syncThemeColor).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"]
  });

  // Register service worker on load.
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    });
  }

  // Skip install UI when already running in standalone mode.
  const isStandalone = () =>
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  if (isStandalone()) return;

  const ua = navigator.userAgent || "";
  const isIos =
    /iphone|ipad|ipod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isIosNonSafari = isIos && /crios|fxios|edgios|opios/i.test(ua);

  let deferredPrompt = null;
  let installBtn = null;
  let iosModal = null;
  let lastTrigger = null;

  function ensureStyles() {
    if (document.getElementById("pwa-styles")) return;
    const style = document.createElement("style");
    style.id = "pwa-styles";
    style.textContent = `
      .pwa-install-btn{white-space:nowrap;gap:6px;display:inline-flex;align-items:center;justify-content:center}
      .pwa-install-btn[hidden]{display:none!important}
      .pwa-pill{position:fixed;left:50%;bottom:max(14px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:180;display:inline-flex;align-items:center;gap:8px;padding:6px 10px 6px 14px;border-radius:999px;background:#18243a;color:#f6f3ec;border:1.5px solid #f2a58f;box-shadow:0 14px 36px rgba(0,0,0,.42);font:600 14px Inter,system-ui,sans-serif}
      :root[data-theme="light"] .pwa-pill{background:#FFFFFF;color:#141413;border-color:#D97757;box-shadow:0 12px 28px rgba(20,20,19,.18)}
      .pwa-pill button{background:none;border:0;color:inherit;font:inherit;cursor:pointer;min-height:36px;padding:0 6px}
      .pwa-pill .pwa-pill-x{opacity:.75;font-size:18px;padding:0 8px}
      .pwa-modal{position:fixed;inset:0;z-index:250;background:rgba(8,12,22,.76);display:none;align-items:center;justify-content:center;padding:16px;overflow-y:auto}
      :root[data-theme="light"] .pwa-modal{background:rgba(20,20,19,.45)}
      .pwa-modal.open{display:flex}
      .pwa-card{width:min(440px,100%);background:#18243a;color:#f6f3ec;border:1.5px solid #f2a58f;border-radius:18px;padding:22px;box-shadow:0 24px 60px rgba(0,0,0,.5);font:15px/1.55 Inter,"Public Sans",system-ui,sans-serif}
      :root[data-theme="light"] .pwa-card{background:#FFFFFF;color:#141413;border-color:#E5E2D9;box-shadow:0 20px 50px rgba(20,20,19,.22)}
      .pwa-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px}
      .pwa-head h3{margin:0;font:700 19px/1.25 Inter,"Public Sans",system-ui,sans-serif}
      .pwa-x{background:none;border:1px solid rgba(255,255,255,.22);color:inherit;border-radius:10px;min-width:40px;min-height:40px;font-size:18px;cursor:pointer;display:grid;place-items:center}
      :root[data-theme="light"] .pwa-x{border-color:#E5E2D9}
      .pwa-sub{margin:0 0 14px;color:#a9b6c9;font-size:14px}
      :root[data-theme="light"] .pwa-sub{color:#6B6860}
      .pwa-steps{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:12px}
      .pwa-steps li{display:flex;align-items:flex-start;gap:11px;background:rgba(15,23,38,.58);border:1px solid #2b3b58;border-radius:12px;padding:11px 13px;font-size:14.5px}
      :root[data-theme="light"] .pwa-steps li{background:#FAF9F5;border-color:#E5E2D9}
      .pwa-num{flex:none;width:24px;height:24px;border-radius:999px;background:#f2a58f;color:#141413;font:700 13px/24px Inter,system-ui,sans-serif;text-align:center;margin-top:1px}
      :root[data-theme="light"] .pwa-num{background:#D97757;color:#FFFFFF}
      .pwa-share-ico{display:inline-block;vertical-align:-3px;margin:0 2px;color:#ffd166}
      :root[data-theme="light"] .pwa-share-ico{color:#C25934}
      .pwa-note{margin:14px 0 0;padding:10px 12px;border-radius:10px;background:rgba(255,209,102,.12);border:1px solid rgba(255,209,102,.32);font-size:13.5px;color:#f6f3ec}
      :root[data-theme="light"] .pwa-note{background:#FAF0EB;border-color:#E5C3B5;color:#141413}
      .pwa-foot{margin-top:16px;display:flex;justify-content:flex-end}
      .pwa-ok{font:600 14px Inter,"Public Sans",system-ui,sans-serif;padding:0 18px;min-height:42px;border-radius:10px;border:0;background:#b8452e;color:#ffffff;cursor:pointer}
      :root[data-theme="light"] .pwa-ok{background:#141413;color:#FFFFFF}
    `;
    document.head.appendChild(style);
  }

  function ensureInstallButton() {
    if (installBtn) return installBtn;
    ensureStyles();

    const headerNav = document.querySelector("header nav");
    const themeBtn = document.getElementById("themeBtn");

    if (headerNav && headerNav.querySelector(".nb")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = "pwaInstallBtn";
      btn.className = "nb pwa-install-btn";
      btn.textContent = "📲 Instalar app";
      btn.setAttribute("aria-label", "Instalar CertiClaude en tu dispositivo");
      btn.hidden = true;
      if (themeBtn && themeBtn.parentElement === headerNav) {
        headerNav.insertBefore(btn, themeBtn);
      } else {
        headerNav.appendChild(btn);
      }
      installBtn = btn;
    } else if (themeBtn && themeBtn.closest("header.top")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = "pwaInstallBtn";
      btn.className = "tghost pwa-install-btn";
      btn.textContent = "📲 Instalar app";
      btn.setAttribute("aria-label", "Instalar CertiClaude en tu dispositivo");
      btn.hidden = true;
      themeBtn.parentElement.insertBefore(btn, themeBtn);
      installBtn = btn;
    } else {
      const pill = document.createElement("div");
      pill.id = "pwaInstallBtn";
      pill.className = "pwa-pill";
      pill.hidden = true;
      pill.innerHTML =
        '<button type="button" class="pwa-pill-go">📲 Instalar app</button>' +
        '<button type="button" class="pwa-pill-x" aria-label="Ocultar aviso de instalación">×</button>';
      pill.querySelector(".pwa-pill-x").addEventListener("click", e => {
        e.stopPropagation();
        pill.hidden = true;
      });
      document.body.appendChild(pill);
      installBtn = pill;
    }

    const clickTarget = installBtn.querySelector?.(".pwa-pill-go") || installBtn;
    clickTarget.addEventListener("click", handleInstallClick);
    return installBtn;
  }

  function showInstallBtn() {
    const btn = ensureInstallButton();
    btn.hidden = false;
  }

  function hideInstallBtn() {
    if (installBtn) installBtn.hidden = true;
  }

  function ensureIosModal() {
    if (iosModal) return iosModal;
    ensureStyles();

    const shareSvg =
      '<svg class="pwa-share-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M12 3v12"/><path d="M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';

    const modal = document.createElement("div");
    modal.id = "pwaIosModal";
    modal.className = "pwa-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "pwaIosTitle");
    modal.setAttribute("aria-hidden", "true");
    modal.innerHTML =
      '<div class="pwa-card">' +
        '<div class="pwa-head">' +
          '<h3 id="pwaIosTitle">Instalar CertiClaude</h3>' +
          '<button type="button" class="pwa-x" id="pwaIosClose" aria-label="Cerrar instrucciones">✕</button>' +
        '</div>' +
        '<p class="pwa-sub">Agrega un acceso directo en tu pantalla de inicio para usar CertiClaude como app:</p>' +
        '<ol class="pwa-steps">' +
          '<li><span class="pwa-num">1</span><span>Toca el botón <b>Compartir</b> ' + shareSvg + ' (ícono cuadrado con flecha hacia arriba) en la barra de Safari.</span></li>' +
          '<li><span class="pwa-num">2</span><span>Desplázate y elige <b>«Agregar a inicio»</b> (o <i>Añadir a pantalla de inicio</i>), luego pulsa <b>Agregar</b>.</span></li>' +
        '</ol>' +
        (isIosNonSafari
          ? '<p class="pwa-note">Si no ves la opción, abre <b>certiclaude.vercel.app</b> en Safari.</p>'
          : "") +
        '<div class="pwa-foot"><button type="button" class="pwa-ok" id="pwaIosOk">Entendido</button></div>' +
      '</div>';

    modal.addEventListener("click", e => {
      if (e.target === modal) closeIosModal();
    });
    modal.querySelector("#pwaIosClose").addEventListener("click", closeIosModal);
    modal.querySelector("#pwaIosOk").addEventListener("click", closeIosModal);
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && modal.classList.contains("open")) closeIosModal();
    });

    document.body.appendChild(modal);
    iosModal = modal;
    return modal;
  }

  function openIosModal(trigger) {
    lastTrigger = trigger || document.activeElement;
    const modal = ensureIosModal();
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    const closeBtn = modal.querySelector("#pwaIosClose");
    try { closeBtn.focus({ preventScroll: true }); } catch {}
  }

  function closeIosModal() {
    if (!iosModal || !iosModal.classList.contains("open")) return;
    iosModal.classList.remove("open");
    iosModal.setAttribute("aria-hidden", "true");
    if (lastTrigger && lastTrigger.isConnected) {
      try { lastTrigger.focus({ preventScroll: true }); } catch {}
    }
    lastTrigger = null;
  }

  async function handleInstallClick(e) {
    if (deferredPrompt) {
      const promptEvent = deferredPrompt;
      deferredPrompt = null;
      hideInstallBtn();
      try {
        promptEvent.prompt();
        await promptEvent.userChoice;
      } catch {}
      return;
    }
    if (isIos) {
      openIosModal(e.currentTarget);
    }
  }

  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    deferredPrompt = e;
    showInstallBtn();
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    hideInstallBtn();
    closeIosModal();
  });

  if (isIos) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", showInstallBtn, { once: true });
    } else {
      showInstallBtn();
    }
  }
})();
