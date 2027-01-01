# munacra

An agent-first 2:1 isometric game in [Blood](https://github.com/anomalyco/blood) — overgrown 2188 cyberpunk mobile-base building, colony management, and tower defense.

## Layout

- `pkg/sim/` — Pure Blood (`caps: []`) simulation loop, state machine, collision, and tests (zero art, zero browser deps)
- `pkg/wasm/` — Thin WASM FFI bridge exporting `pkg/sim` to the browser
- `assets/` — Art & media (`assets/scenes/`, `assets/sprites/`), completely separate from simulation code
- `web/` — Thin browser shell (`web/src/app.js` loop/input, `web/src/renderer.js` swappable canvas renderer, `web/src/iso.js` 2:1 projection, `web/dev.ts` Bun dev server with auto-reload)
- `docs/` — [design.md](docs/design.md), [setting.md](docs/setting.md), [story.md](docs/story.md), [player-character.md](docs/player-character.md)

## Quickstart

```sh
blood check && blood test && blood lint
bun run dev
```

## Reference Engines

- [gensprite-org/systole](https://github.com/gensprite-org/systole)
- [devteapot/bloody](https://github.com/devteapot/bloody)
