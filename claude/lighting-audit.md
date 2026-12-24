# Bunker Zero Lighting Audit (24 Dec 2026)

For the session doing the lighting upgrade. Findings only: nothing here has been changed. File references are to `next/src/` at 0.15.5.

## Short Answer
The ingredients are real (Poly Haven HDRI skies, PBR materials, image-based light, a shadow-casting sun, contact shadows). The way they are combined is hand-tuned per object, so the parts don't agree with each other.

## Causes, Most Likely To Matter First
1. **The night stages aren't lit by the sky you see.** Desert, arctic and city all use the same `night_1k.hdr` for reflections and ambient light. The backdrop is then repainted per stage in a shader (teal, rose, orange fire glow), and the light never gets those colours (`world.js` `buildWorld`).
   - That photo's lower half is almost as bright as its upper half (average luminance colour 0.49/0.55/0.54 below, 0.84/0.90/0.90 above) and nearly grey, so objects are lit from below as well as above. Its brightest point is 84 degrees up, while the visible glow is on the horizon.
2. **The sun doesn't match the sky.** The visible sun is 2.5 degrees up and 6 right (`SUN_DIR`). The light that casts shadows was pushed up by hand:

   | Stage | Light height | Direction (right of ahead) |
   |---|---|---|
   | Coast | 13 deg | 7 |
   | Desert | 26 deg | 7 |
   | City | 28 deg | -18 |
   | Arctic | 21 deg | -24 |

   By calculation the coast photo's own bright spot (5 deg up) also lands about 67 deg left of ahead after `environmentRotation`. Confirm that one in a render (chrome ball) before relying on it.
3. **Ambient light is counted three times.** HDRI light, plus a hemisphere light, plus an unshadowed directional "fill" from behind the player. This flattens shapes and washes out shadows.
4. **Materials are tuned one by one.** 33 `envMapIntensity` settings from 0.25 to 1.8, plus colours multiplied by up to 1.5 or down to 0.38, forced metalness and roughness, and about 9 places where a model's own colour map is reused as self-glow so it stays readable. Neighbouring objects respond to the same light differently, which is what "pasted in" looks like.
5. **Sky and world use different tone curves.** The backdrop is an 8-bit image drawn with `toneMapped: false`; everything else goes through Neutral tone mapping (`core.js:21`).
6. **Explosions barely light the scene.** Two point lights on PC, one on the lite tier, intensity capped at 9, 14 m default reach, no shadows (`fx.js` `flash`). The new explosions are much brighter than the light they give.
7. **One shadow map covers 280 x 240 m** at 2048 (about 14 cm a pixel), soft PCF, refreshed 30 times a second. Fine far off, soft and floaty near the tank. Contact shadows (jss-look) help only within a few metres.
8. **Fog is one flat colour per stage**, not taken from the sky behind it.

## Suggested Order
1. One HDRI per stage that matches its backdrop; make the backdrop and the light from the same file. The library already has HDR skies: `Game Assets\Textures\Poly Haven Skies` (belfast_sunset, evening_road_01, industrial_sunset_02, kloppenheim_02 and 06, qwantani_night, snow_field_2, all 4K) and `Textures\HDRI`.
2. Read sun direction, sun colour, ambient and fog colour from that HDRI. Remove the sun's soft disc from the ambient copy so it isn't counted twice.
3. Drop the hemisphere and fill lights, then reset materials to `envMapIntensity` 1 and real albedo, and remove self-glow that isn't a lamp. Fix readability with rim light and exposure, not per-model glow.
4. Same tone curve for sky and world.
5. Explosion light: more reach, colour and fall-off driven by the effects engine.
6. Close and far shadow maps (two cascades).

Make a chrome ball, grey ball and colour chart scene first and judge each step against it.

## Limits To Keep
- Whole frame 10 ms or less for the slowest 5% at the busiest moment, 1080p on the RTX. Now: coast 6.4, city 6.3, arctic 6.2, desert 8.2 ms.
- Phone memory 160 MB peak. Now: coast 155, city 150, arctic 147, desert 134, so extra HDRIs must be small (1K or less).
- Shared look engine master: `jakey-snakey-studios.github.io/studio/jss-look.js` (0.6.3). Edit the master, then copy it out.
- `?look=0` shows the picture without the studio look. Card tests go through `tools/qa/card.mjs`.
- Work on `next/` only. Another session is finishing 0.16 in this folder, so use a separate worktree or agree who edits `world.js`, `core.js` and `fx.js`.
