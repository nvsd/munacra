# Sprite kits

Every modelled prop, wall, deck and hull sprite, in the found, cleaned and repaired conditions.

- `kits/`: one `.sculta` model and one `.json` per prop, and the shared `style.json` palette. Edit these, never the PNGs.
- `build.sh`: rebuilds `out/` using the `sculta-sprite-kit` skill.
- `install.py`: copies the sprites the game draws to `assets/kit/` and rewrites `pkg/native/kits.blood`.
- `repixel.py`: puts the natural art and the character on the same pixel grid and palette. `install.py` runs it.

After changing a kit: `tools/sprite_kits/build.sh && python3 tools/sprite_kits/install.py`, then `blood check`.
Both steps leave an image alone when its pixels have not changed, so git lists only real changes. On Linux, run
`tools/linux_setup.sh` first.

To draw a state the game does not show yet, use its constant in `pkg/native` and run `install.py`:
`out/bed_aged_fixed_v0.png` is `K_BED_AGED_FIXED_0`.
