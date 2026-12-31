# Munacra Design

**Munacra** is an agent-first 2D game engine in [Blood](https://github.com/anomalyco/blood) built for a **mobile-base colony management & tower-defense** game:

- **Mobile Base (Caravan / Raft / Frontier Crawler):** Your colony lives on a modular, expandable moving rig drifting across an untamed frontier. Expand the hull tile-by-tile, anchor or cruise to harvest passing salvage, and wire up power, lamps, walls, and turrets.
- **Cozy-Inside / Scary-Outside Day-Night Loop:**
  - **Day:** Bright, peaceful, active — expand the deck, upgrade structures, collect drifting salvage, and interact with your crew.
  - **Night:** Pitch-black danger closes in outside your hull as glowing-eyed stalkers emerge from the void. Inside your walled, lit mobile base, warm amber light pools from the Core Reactor and lamps keep the crew safe and cozy while perimeter turrets hold the line.
- **Art Direction (Top-Down / 3/4 Camera + Painterly Atmospheric Pixel Art):**
  - Keep the **top-down / 3/4 simulation camera** (RimWorld / Factorio readability) while using a **moody, painterly, low-saturation pixel-art palette** (inspired by *Kingdom Two Crowns*): weathered dark stone/iron, warm timber, muted slate-violet skies/mist, and dark reflective water/expanse beneath the hovering rig so warm amber hearth/lantern light and shimmering reflections pop dramatically against the dark.

## Core Principles

1. **Pure simulation core (`caps: []`).** Every simulation package compiles with zero host I/O, GPU, or wall-clock dependencies. The entire game can tick thousands of steps headless inside `blood test` for economy, pathfinding, and deadlock verification.
2. **Engine owns the clock.** Fixed-timestep ticks (`step(n)`), deterministic RNG seeds, state snapshots, rewind, and replay are first-class primitives—not an afterthought.
3. **Text-first agent inspection.** Coding agents should never have to guess game state from screenshots alone. Every world exposes compact structured/ASCII snapshots (`render_to_text()`) alongside visual rendering.
4. **Data-driven worlds, ordinary Blood rules.** Scenes, recipes, tech trees, and entity blueprints live in strict schema-checked JSON/data (unknown fields are errors). Simulation rules are plain Blood functions.
5. **No 3D bloat.** All spatial, rendering, and navigation primitives are 2D-native (tile grids, 2D spatial hashes, layered sprites/9-slice/SDF text, 2D nav/flowfields).

---

## Reference Frameworks

When designing new subsystems, inspect these two open-source Blood engines as primary references:

### 1. [`gensprite-org/systole`](https://github.com/gensprite-org/systole)
*Reference for agent ergonomics, CLI workflow, and keeping the API small.*

| Pattern to borrow | Why it fits Munacra |
| :--- | :--- |
| **JSON scenes + strict unknown-field rejection** | Agents edit levels/blueprints directly without recompiling and catch typos immediately. |
| **Engine-owned loop (`pause` / `step` / `rewind` / `replay`)** | Essential for diagnosing colony/factory bugs that appear at tick 10,000. |
| **Text-first inspection + optional frame capture** | Keeps agent token cost low and assertions deterministic. |
| **Flat, raylib-inspired public API** | Fits cleanly inside an agent's context window. |
| **`needs` / `provide` capability boundaries** | Lets tests inject fake clocks, inputs, and RNGs with zero globals. |
| **Vendored graphics deps (`bgpu`)** | Reproducible offline builds targeting Metal/Vulkan/WebGPU. |

### 2. [`devteapot/bloody`](https://github.com/devteapot/bloody)
*Reference for high-entity simulation architecture, 2D rendering, and formal verification.*

| Pattern to borrow | Why it fits Munacra |
| :--- | :--- |
| **Generational columnar ECS + `Relation<R>`** | Scales to thousands of colonists, stockpiles, belts, and projectiles without GC pauses. |
| **`SpatialGrid2D`** | Fast neighbor queries for hauling, turret targeting, and crowd avoidance. |
| **Immediate-mode `Draw2D` + 9-slice + SDF text + Flexbox/Grid UI** | Covers 100% of *RimWorld*/*Factorio* HUDs, inspectors, and tilemaps. |
| **2D navigation (`A*` + ORCA crowd avoidance)** | Core requirement for colonist pathing and unit waves. |
| **`verify.spec` + `@budget(max_heap_allocs: 0)` in `blood test`** | Proves economy/ECS invariants and catches per-tick allocation regressions automatically. |
| **Typed JSON-RPC agent commands with undo/redo** | Clean bridge if we add a live interactive agent harness later. |

---

## Planned Package Layout

```text
munacra/
├── workspace.blood
├── pkg/
│   ├── sim/        # Fixed-step clock, World state, deterministic tick, render_to_text()
│   ├── ecs/        # (planned) Generational IDs, columnar tables, Relation<R>
│   ├── grid/       # (planned) TileMap2D, SpatialGrid2D, flowfields / A* pathing
│   ├── economy/    # (planned) Resource pools, recipes, bills, deadlock/invariant checks
│   ├── render2d/   # (planned) Draw2D command stream, sprites, 9-slice, SDF text (bgpu / WebGPU)
│   └── cli/        # (planned) Headless runner: step, inspect, replay, screenshot
└── games/          # (planned) Reference playable demos (colony, factory, side-scroller)
```

## Milestones

1. **M1 — Headless Deterministic Kernel (`pkg/sim`):** Fixed-step clock, deterministic RNG, entity/tile state, ASCII/JSON text snapshot, and `blood test` verification. *(Started)*
2. **M2 — 2D Grid & Columnar ECS (`pkg/ecs`, `pkg/grid`):** Generational entities, `SpatialGrid2D`, A* / flowfield pathing, and tick-diff replay log.
3. **M3 — Economy & Simulation Invariants (`pkg/economy`):** Recipe/bill queues, buffer/backpressure primitives, and headless 10,000-tick balance tests.
4. **M4 — 2D Renderer & CLI Harness (`pkg/render2d`, `pkg/cli`):** `Draw2D` + `bgpu` (native Metal/Vulkan + WASM/WebGPU) and `munacra step|inspect|replay|capture` CLI.
