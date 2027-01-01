export function createDefaultConfig() {
  return {
    darkness: 45,
    overrideDarkness: true,
    coreRadius: 280,
    coreBloom: 32,
    lanternRadius: 120,
    vignette: 65,
    ambientColor: "#050812",
    coreColor: "#ffb24e",
    rainCount: 65,
    rainWind: -2,
    rainSpeed: 11,
    rainAlpha: 18,
    fog: 20,
    embers: 10,
    driveShake: 12,
    simSpeed: 1,
    debugGrid: false,
    debugCollision: false,
    debugAnchors: false,
  };
}

const PRESETS = {
  dusk: {
    darkness: 48, overrideDarkness: true, ambientColor: "#140b18", coreColor: "#ffb24e",
    coreRadius: 290, coreBloom: 34, lanternRadius: 125, vignette: 62,
    rainCount: 55, rainWind: -2, rainSpeed: 10, rainAlpha: 16, fog: 24, embers: 12,
  },
  night: {
    darkness: 92, overrideDarkness: true, ambientColor: "#04060d", coreColor: "#ff9d3b",
    coreRadius: 270, coreBloom: 44, lanternRadius: 115, vignette: 80,
    rainCount: 135, rainWind: -5, rainSpeed: 16, rainAlpha: 26, fog: 34, embers: 16,
  },
  day: {
    darkness: 12, overrideDarkness: true, ambientColor: "#121a1e", coreColor: "#ffc46b",
    coreRadius: 220, coreBloom: 18, lanternRadius: 70, vignette: 35,
    rainCount: 15, rainWind: -1, rainSpeed: 8, rainAlpha: 10, fog: 12, embers: 6,
  },
};

export function initDevPanel(config, callbacks) {
  const dock = document.getElementById("dev-dock");
  const reopenBtn = document.getElementById("dock-reopen");
  const readout = document.getElementById("dock-readout");

  function toggleDock() {
    const collapsed = dock.classList.toggle("collapsed");
    reopenBtn.classList.toggle("visible", collapsed);
    callbacks.onResize();
  }

  document.getElementById("btn-hide-dock").addEventListener("click", toggleDock);
  reopenBtn.addEventListener("click", toggleDock);

  for (const [btnId, grpId] of [["btn-toggle-lighting", "grp-lighting"], ["btn-toggle-weather", "grp-weather"]]) {
    const btn = document.getElementById(btnId);
    const grp = document.getElementById(grpId);
    btn.addEventListener("click", () => {
      const hidden = grp.classList.toggle("hidden");
      btn.classList.toggle("active", !hidden);
      callbacks.onResize();
    });
  }

  const rangeBindings = [
    ["ctl-darkness", "val-darkness", "darkness", (v) => `${v}%`],
    ["ctl-core-rad", "val-core-rad", "coreRadius", (v) => `${v}`],
    ["ctl-core-int", "val-core-int", "coreBloom", (v) => `${v}%`],
    ["ctl-lantern", "val-lantern", "lanternRadius", (v) => `${v}`],
    ["ctl-vignette", "val-vignette", "vignette", (v) => `${v}%`],
    ["ctl-rain-count", "val-rain-count", "rainCount", (v) => `${v}`],
    ["ctl-rain-wind", "val-rain-wind", "rainWind", (v) => `${v}`],
    ["ctl-rain-speed", "val-rain-speed", "rainSpeed", (v) => `${v}`],
    ["ctl-rain-alpha", "val-rain-alpha", "rainAlpha", (v) => `${v}%`],
    ["ctl-fog", "val-fog", "fog", (v) => `${v}%`],
    ["ctl-embers", "val-embers", "embers", (v) => `${v}`],
    ["ctl-shake", "val-shake", "driveShake", (v) => (v / 10).toFixed(1)],
  ];

  function syncUi() {
    for (const [id, valId, key, fmt] of rangeBindings) {
      const el = document.getElementById(id);
      const valEl = document.getElementById(valId);
      el.value = String(config[key]);
      valEl.textContent = fmt(config[key]);
    }
    document.getElementById("ctl-ambient-col").value = config.ambientColor;
    document.getElementById("ctl-core-col").value = config.coreColor;
    document.getElementById("dbg-grid").checked = config.debugGrid;
    document.getElementById("dbg-coll").checked = config.debugCollision;
    document.getElementById("dbg-anchors").checked = config.debugAnchors;
    document.getElementById("dbg-override-dark").checked = config.overrideDarkness;
  }

  for (const [id, valId, key, fmt] of rangeBindings) {
    const el = document.getElementById(id);
    const valEl = document.getElementById(valId);
    el.addEventListener("input", () => {
      config[key] = Number(el.value);
      valEl.textContent = fmt(config[key]);
    });
  }

  document.getElementById("ctl-ambient-col").addEventListener("input", (e) => { config.ambientColor = e.target.value; });
  document.getElementById("ctl-core-col").addEventListener("input", (e) => { config.coreColor = e.target.value; });
  document.getElementById("dbg-grid").addEventListener("change", (e) => { config.debugGrid = e.target.checked; });
  document.getElementById("dbg-coll").addEventListener("change", (e) => { config.debugCollision = e.target.checked; });
  document.getElementById("dbg-anchors").addEventListener("change", (e) => { config.debugAnchors = e.target.checked; });
  document.getElementById("dbg-override-dark").addEventListener("change", (e) => { config.overrideDarkness = e.target.checked; });

  const speedBtns = [...document.querySelectorAll("button[data-speed]")];
  for (const b of speedBtns) {
    b.addEventListener("click", () => {
      config.simSpeed = Number(b.dataset.speed);
      speedBtns.forEach((x) => x.classList.toggle("active", x === b));
    });
  }

  document.getElementById("btn-step").addEventListener("click", () => callbacks.onStepOne());
  document.getElementById("btn-interact").addEventListener("click", () => callbacks.onInteract());
  document.getElementById("btn-reset").addEventListener("click", () => callbacks.onReset());

  for (const [id, preset] of [["preset-dusk", PRESETS.dusk], ["preset-night", PRESETS.night], ["preset-day", PRESETS.day]]) {
    document.getElementById(id).addEventListener("click", () => {
      Object.assign(config, preset);
      syncUi();
    });
  }

  const copyBtn = document.getElementById("btn-copy-json");
  copyBtn.addEventListener("click", () => {
    navigator.clipboard?.writeText(JSON.stringify(config, null, 2));
    copyBtn.textContent = "Copied";
    setTimeout(() => { copyBtn.textContent = "Copy JSON"; }, 900);
  });

  window.addEventListener("keydown", (e) => {
    if (e.code === "F2") {
      e.preventDefault();
      toggleDock();
    } else if (e.code === "F1") {
      e.preventDefault();
      const next = !(config.debugGrid && config.debugCollision && config.debugAnchors);
      config.debugGrid = next;
      config.debugCollision = next;
      config.debugAnchors = next;
      syncUi();
    }
  });

  syncUi();
  return {
    setReadout(text) { readout.textContent = text; },
  };
}
