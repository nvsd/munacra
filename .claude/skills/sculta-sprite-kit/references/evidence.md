# Where the rules come from

Checked 1 January 2027.

## Backed by a source

- **Render small 3D models to sprites with no anti-aliasing.** Dead Cells did this so changes did not mean
  redrawing. Its artist also reports flickering pixels in animation and limited detail as unsolved costs.
  https://www.gamedeveloper.com/production/art-design-deep-dive-using-a-3d-pipeline-for-2d-animation-in-i-dead-cells-i-
- **Agree the footprint first, prove plain shapes, stress-test them, then add art; choose readable names
  early.** Bethesda's kit process for Skyrim. It also warns of "art fatigue" from visible repeats. This is
  about 3D building kits, so applying it to single props is our extension.
  https://www.gamedeveloper.com/design/skyrim-s-modular-approach-to-level-design
- **Keep variations, directions, tint, shadow and glow as separate data, not separate paintings.** Factorio's
  sprite formats have fields for each.
  https://lua-api.factorio.com/latest/types/Sprite.html
  https://lua-api.factorio.com/latest/types/Sprite4Way.html
  https://lua-api.factorio.com/latest/types/SpriteVariations.html

## Our own judgement

- The number of looks and states to make, the wear amounts, and the 5% "players may miss it" threshold.
- Decals as separate layers. It saves sprites, but each marking needs a position per state and view.
- One shared palette per game.
- One anchor point cannot sort every large prop. Another published skill (isometric-ops, in
  0xDarkMatter/claude-mods) says the same, but we found no first-hand studio or engine source.

## Left out on purpose

- Normal maps. Dead Cells exports them so sprites react to moving lights; add them only if the game's
  renderer can use them.
- Characters and animation, which need rigs and frame clean-up.
