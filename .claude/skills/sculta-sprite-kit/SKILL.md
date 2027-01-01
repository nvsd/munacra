---
name: sculta-sprite-kit
description: Make 2:1 isometric pixel-art game props from Sculta models as complete kits - one model giving every state (closed, open, looted), look (colour, rust), decal (numbers) and camera view, with matching anchors and automatic checks. Use when creating or changing a game prop, furniture, machine or container sprite, adding a state or variation to one, or planning which sprites a prop needs. Not for characters, animation, terrain tiles or photo-real art.
---

# Sculta sprite kits

One prop = one Sculta model plus one `kit.json`. The script renders every sprite from them. Never fix a
sprite by hand: change the model or the kit and rebuild, or the fix is lost at the next build.

Needs Pillow and Sculta 0.6 on PATH or in `SCULTA`. If Sculta is missing, say so and ask before installing it.

## Decide what the prop needs

| Part | Use it when | Where it goes |
|---|---|---|
| State | its shape changes in play | `states`: sets model variables |
| Look | same shape and behaviour, different colour or wear | `looks` |
| Decal | small marking that varies on its own | `decals`: separate layer |
| View | the camera can really turn in this game | `views`: quarter turns, default `[0]` |
| Glow | a lit part must ignore room light or flicker | `glow`: separate layer |
| Effect | halo, steam, tinted light | nowhere: the game draws it |

Sprites multiply (states x looks x views), so start with what the game uses today. A state the code cannot
reach yet is art nobody sees: check the code, and tell the user when a state still needs game code.

## Props the player finds, cleans and repairs

Plan these at the shape step. Give a repairable prop three conditions:

- `broken`: missing and hanging parts, plus heavy `grime`. It must read as broken from shape alone.
- `clean`: same breakage where it matters, parts put straight, less `wear`, no light.
- `fixed`: parts replaced, lit, still a little worn.

Containers get `shut`, `open`, `empty`; a prop with loose loot on it gets `searched`. Keep plants the player
clears as a separate sprite over the prop. `clean` and `fixed` often share a shape, so the `--shape` note that
they differ by 0% is fine there, but check they differ in colour.

## Steps

1. **Read the game's rules.** Find tile size, which way the axes run on screen, where props are anchored, how
   draw order works, and the lighting. Look at the existing sprite and at the scene around it.
2. **Shape first.** Write the model in plain blocks with all its states, run with `--shape`, and look at the
   result in the scene, next to its neighbours. Check size, proportions, which way it faces (controls and
   doors face whoever uses them), and that it stands clear of walls. Show the user before adding detail if
   the prop is large, central or one they have already corrected.
3. **Detail the model.** Nothing thinner than about 0.03 units (one pixel on a 64-wide tile) survives.
   Openings need a `dark` lining or the inside merges with the door.
4. **Looks and decals.** Two or three looks are usually plenty; add more only where repeats show on screen.
5. **Build and check.** Fix every `PROBLEM`. Read each `note` and decide. Open the sheet and look at it.
6. **Check in the scene** at real size using the anchor from the JSON, in a scratch copy unless the user asked
   for the game itself to change. Put every state on the same spot: nothing but the moving part may move.

```bash
python3 <skill>/scripts/kit.py path/to/kit.json --out path/to/out [--shape]
```

Output: `name_look_state_vN.png`, `name_decal-KEY_state_vN.png`, `name.json` and `name_sheet.png`. All sprites
of one view share a canvas and an anchor, so the game swaps states and overlays decals without any offsets.

## Model rules

- Z is up and 1 unit is 1 tile. In view 0, +X runs down-left and +Y down-right. Build from (0,0) outwards.
- Give every part a plain `mat("name")`, on one line. The name picks a six-step colour ramp, dark to light,
  from the style file; the model holds no colours. At most 12 materials.
- A state variable is a plain line such as `swing = 0`, which the kit overrides per state.
- End a part with `# when: open, looted` to keep it only in those states.
- To hinge a part: `| move(-hx,-hy,0) | rot(0,0,0-swing) | move(hx,hy,0)`.

## Kit fields

- `footprint` in tiles and `height` in units. Every state must fit, including an open door.
- `offset` moves the model inside its footprint, to clear thick walls.
- `depth` in units for parts below the floor; `bleed` in tiles for parts that overhang, such as walls on a
  tile edge or a swinging door.
- Inside a state, next to model variables: `wear` (added to the look's wear), `moss`, `grime`, `swap`.
- `glow`: materials that light up. They also come out as `name_glow_state_vN.png`, drawn at full brightness.
- `stains`: materials `grime` discolours (china, cloth). `folds`: cloth drawn with creases.
- `stamps`: pixel rows for what modelling cannot show at this size, such as springs. Kept out of `--shape`.
- `looks.X`: `seed`, `wear` (`{"steel": 0.46}`; about 0.4 light, 0.65 heavy) and `swap` (`{"steel": "teal"}`).
- `decals.X`: `text` (digits and `-`) and `on`, giving `at` and `normal` (`x`, `-x`, `y`, `-y`) per state, or
  `"*"` for all. Leave a state out when the marking is hidden in it: the script skips faces turned away from
  the camera, but does not know when another part is in front.

Share one style file across all the game's props. `examples/locker/` is a complete kit to copy.

## Limits

- Wear is made for painted metal. Cloth and springs rely on `folds` and `stamps`, tuned for view 0 only.
- Props over more than one tile can sort wrongly from one anchor. Use the JSON's `footprint` for draw order,
  or split the prop.
- The checks cannot judge looks. A kit that passes can still be ugly or unreadable.

Why these rules, with sources and what is only our own judgement: `references/evidence.md`.
