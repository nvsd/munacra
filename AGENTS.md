# AGENTS.md — Munacra

This is a **Blood** workspace (`workspace.blood` lists member packages) for **munacra**, an agent-first 2D simulation game engine.

## Blood Workflow

- Run `blood guide` for syntax/laws, `blood guide std` for typed stdlib signatures, and `blood guide list` for all topics.
- Explore symbols with `blood map` and `blood show SYM --sig --callers` instead of grepping raw files.
- Always run `blood check` and `blood test` after edits (both auto-sync disk). Run `blood lint` before committing.

## Architectural Rules

1. **Keep simulation packages pure (`caps: []`).** `pkg/sim` (and future `pkg/ecs`, `pkg/grid`, `pkg/economy`) must never depend on host I/O, wall clocks, or GPU APIs. Pass time/RNG/inputs explicitly or via Blood `needs` / `provide`.
2. **Determinism is non-negotiable.** Same seed + same input stream must produce identical state and identical `render_to_text()` output across runs.
3. **Text-first verification.** Every new simulation subsystem must include headless `blood test` coverage that steps the simulation and asserts invariants (not just "it compiles").
4. **Consult the reference engines before inventing abstractions:**
   - **API ergonomics, JSON scenes, replay loop, CLI:** `https://github.com/gensprite-org/systole`
   - **Columnar ECS, `SpatialGrid2D`, `Draw2D`, nav, formal checks:** `https://github.com/devteapot/bloody`
