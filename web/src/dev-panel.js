const STORAGE_KEY = "munacra_dev_ui_v1";

function loadSavedState() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

export function createDefaultConfig() {
  const defaults = {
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
  const saved = loadSavedState();
  return saved.config ? { ...defaults, ...saved.config } : defaults;
}

export function initDevPanel(config, callbacks) {
  const dock = document.getElementById("dev-dock");
  const reopenBtn = document.getElementById("dock-reopen");
  const readout = document.getElementById("dock-readout");
  const saved = loadSavedState();

  const uiState = {
    open: Boolean(saved.open),
    tab: saved.tab || "sim",
    height: saved.height || 224,
    assetCategory: saved.assetCategory || "all",
  };

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...uiState, config }));
    } catch {
      // ignore storage quota/privacy errors
    }
  }

  function applyDockOpen(isOpen) {
    uiState.open = isOpen;
    dock.classList.toggle("collapsed", !isOpen);
    reopenBtn.classList.toggle("visible", !isOpen);
    if (uiState.height) dock.style.height = `${uiState.height}px`;
    callbacks.onResize();
    persist();
  }

  function toggleDock() {
    applyDockOpen(!uiState.open);
  }

  document.getElementById("btn-hide-dock").addEventListener("click", toggleDock);
  reopenBtn.addEventListener("click", toggleDock);

  // Drag-to-resize handle on top edge of dev dock
  const resizer = document.getElementById("dock-resizer");
  let resizing = false;
  resizer.addEventListener("mousedown", (e) => {
    e.preventDefault();
    resizing = true;
    resizer.classList.add("dragging");
  });
  window.addEventListener("mousemove", (e) => {
    if (!resizing) return;
    const maxH = Math.floor(window.innerHeight * 0.75);
    const nextH = Math.max(120, Math.min(maxH, window.innerHeight - e.clientY));
    uiState.height = nextH;
    dock.style.height = `${nextH}px`;
    callbacks.onResize();
  });
  window.addEventListener("mouseup", () => {
    if (!resizing) return;
    resizing = false;
    resizer.classList.remove("dragging");
    persist();
  });

  // Single-active-tab switcher (BWF-style bottom dock, zero stacking)
  const tabBtns = [...document.querySelectorAll("button.tab-btn[data-tab]")];
  const panes = {
    sim: document.getElementById("pane-sim"),
    assets: document.getElementById("pane-assets"),
    debug: document.getElementById("pane-debug"),
    lighting: document.getElementById("pane-lighting"),
    weather: document.getElementById("pane-weather"),
  };

  let allAssets = [];
  let activeCategory = uiState.assetCategory;
  let selectedAsset = null;
  let previewFlipX = false;
  let previewRot = 0;

  function applyPreviewTransform() {
    previewImg.style.transform = `scaleX(${previewFlipX ? -1 : 1}) rotate(${previewRot}deg)`;
  }

  function activateTab(name) {
    uiState.tab = name;
    for (const b of tabBtns) b.classList.toggle("active", b.dataset.tab === name);
    for (const [k, el] of Object.entries(panes)) el.classList.toggle("active", k === name);
    if (name === "assets" && allAssets.length === 0) loadAssets();
    persist();
  }

  for (const b of tabBtns) {
    b.addEventListener("click", () => activateTab(b.dataset.tab));
  }

  // Asset Explorer
  const assetTabs = document.getElementById("asset-tabs");
  const assetGrid = document.getElementById("asset-grid");
  const previewBox = document.getElementById("asset-preview-box");
  const previewImg = document.getElementById("asset-preview-img");
  const previewPath = document.getElementById("asset-preview-path");
  const previewDims = document.getElementById("asset-preview-dims");
  const copyAssetBtn = document.getElementById("btn-copy-asset");

  function formatBytes(b) {
    return b >= 1024 ? `${(b / 1024).toFixed(1)} KB` : `${b} B`;
  }

  function selectAsset(item, cardEl) {
    selectedAsset = item;
    previewFlipX = false;
    previewRot = 0;
    applyPreviewTransform();
    for (const c of assetGrid.querySelectorAll(".asset-card")) c.classList.remove("selected");
    if (cardEl) cardEl.classList.add("selected");
    previewImg.src = item.path;
    previewPath.textContent = item.name;
    previewPath.title = item.path;
    previewDims.textContent = formatBytes(item.bytes);
    previewImg.onload = () => {
      previewDims.textContent = `${previewImg.naturalWidth}×${previewImg.naturalHeight} · ${formatBytes(item.bytes)}`;
    };
  }

  function renderAssets() {
    const cats = ["all", ...new Set(allAssets.map((a) => a.category))];
    assetTabs.innerHTML = "";
    for (const cat of cats) {
      const b = document.createElement("button");
      b.className = `d-btn ${cat === activeCategory ? "active" : ""}`;
      b.textContent = cat;
      b.addEventListener("click", () => {
        activeCategory = cat;
        uiState.assetCategory = cat;
        persist();
        renderAssets();
      });
      assetTabs.appendChild(b);
    }

    const filtered = activeCategory === "all" ? allAssets : allAssets.filter((a) => a.category === activeCategory);
    assetGrid.innerHTML = "";
    filtered.forEach((item, idx) => {
      const card = document.createElement("div");
      card.className = `asset-card ${selectedAsset?.path === item.path ? "selected" : ""}`;
      card.innerHTML = `
        <div class="asset-thumb"><img src="${item.path}" alt="${item.name}" loading="lazy" /></div>
        <div class="asset-name" title="${item.path}">${item.name}</div>
        <div class="asset-meta">${item.category} · ${formatBytes(item.bytes)}</div>
      `;
      card.addEventListener("click", () => selectAsset(item, card));
      assetGrid.appendChild(card);
      if (!selectedAsset && idx === 0) selectAsset(item, card);
    });
  }

  async function loadAssets() {
    try {
      const res = await fetch("/__assets");
      allAssets = await res.json();
      renderAssets();
    } catch (err) {
      previewPath.textContent = `Error: ${err.message}`;
    }
  }

  document.getElementById("btn-asset-refresh").addEventListener("click", loadAssets);
  document.getElementById("btn-asset-bg").addEventListener("click", () => {
    previewBox.classList.toggle("solid");
  });
  document.getElementById("btn-asset-flip").addEventListener("click", () => {
    previewFlipX = !previewFlipX;
    applyPreviewTransform();
  });
  document.getElementById("btn-asset-rot").addEventListener("click", () => {
    previewRot = (previewRot + 90) % 360;
    applyPreviewTransform();
  });
  document.getElementById("btn-asset-reset-xf").addEventListener("click", () => {
    previewFlipX = false;
    previewRot = 0;
    applyPreviewTransform();
  });
  copyAssetBtn.addEventListener("click", () => {
    if (!selectedAsset) return;
    navigator.clipboard?.writeText(selectedAsset.path);
    copyAssetBtn.textContent = "Copied";
    setTimeout(() => { copyAssetBtn.textContent = "Copy"; }, 900);
  });

  // Sliders & checkboxes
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
      persist();
    });
  }

  document.getElementById("ctl-ambient-col").addEventListener("input", (e) => { config.ambientColor = e.target.value; persist(); });
  document.getElementById("ctl-core-col").addEventListener("input", (e) => { config.coreColor = e.target.value; persist(); });
  document.getElementById("dbg-grid").addEventListener("change", (e) => { config.debugGrid = e.target.checked; persist(); });
  document.getElementById("dbg-coll").addEventListener("change", (e) => { config.debugCollision = e.target.checked; persist(); });
  document.getElementById("dbg-anchors").addEventListener("change", (e) => { config.debugAnchors = e.target.checked; persist(); });
  document.getElementById("dbg-override-dark").addEventListener("change", (e) => { config.overrideDarkness = e.target.checked; persist(); });

  const speedBtns = [...document.querySelectorAll("button[data-speed]")];
  for (const b of speedBtns) {
    b.addEventListener("click", () => {
      config.simSpeed = Number(b.dataset.speed);
      speedBtns.forEach((x) => x.classList.toggle("active", x === b));
      persist();
    });
  }

  document.getElementById("btn-step").addEventListener("click", () => callbacks.onStepOne());
  document.getElementById("btn-interact").addEventListener("click", () => callbacks.onInteract());
  document.getElementById("btn-reset").addEventListener("click", () => callbacks.onReset());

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
  speedBtns.forEach((x) => x.classList.toggle("active", Number(x.dataset.speed) === config.simSpeed));
  activateTab(uiState.tab);
  applyDockOpen(uiState.open);
  return {
    setReadout(text) { readout.textContent = text; },
  };
}
