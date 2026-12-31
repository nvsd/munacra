# munacra

An **agent-first 2D game engine** written in [Blood](https://github.com/anomalyco/blood), built for deep 2D simulation, colony, automation, and side-scrolling strategy games (*RimWorld*, *Factorio*, *Kingdom Two Crowns*).

There is no GUI scene editor. Worlds are deterministic data, simulation cores are pure Blood (`caps: []`), and coding agents build, step, inspect (text-first), replay, and verify games directly from the CLI.

## Reference Frameworks

`munacra` intentionally combines the best patterns from two open-source agent-first Blood engines:

1. **[gensprite-org/systole](https://github.com/gensprite-org/systole)** — ergonomic agent loop & simplicity
   - Flat, raylib-style API and JSON-serializable scenes
   - Engine-owned tick loop with `pause`, `step`, `rewind`, and `replay`
   - Text-first state inspection (pictures only when text isn't enough)
   - Blood `needs` / `provide` capability injection for headless test fakes
2. **[devteapot/bloody](https://github.com/devteapot/bloody)** — high-entity simulation architecture
   - Pure `caps: []` pluggable domain modules
   - Generational columnar ECS (`Columns`, `Relation<R>`) and `SpatialGrid2D`
   - Immediate-mode `Draw2D` (9-slice, SDF text, sprites) + Flexbox/Grid UI layout
   - `nav` (A* pathfinding + ORCA crowd avoidance)
   - Formal invariant checks (`verify.spec`) and zero-alloc hot-loop checks in `blood test`

See [DESIGN.md](DESIGN.md) for the full architectural blueprint and [AGENTS.md](AGENTS.md) for coding-agent workflow rules.

## Quickstart

Requires Blood `0.0.28` (`blood --version`).

```sh
blood check
blood test
blood lint
```

## Workspace Layout

- `pkg/sim` — Pure (`caps: []`) deterministic fixed-timestep simulation kernel & text-snapshot primitives
- `DESIGN.md` — Architecture, reference patterns, and milestone roadmap
- `AGENTS.md` — Rules and CLI workflow for coding agents
