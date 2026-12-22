# Bunker Zero: Pre-Production Notes

Stage: Style Frame (0.3.0). Pitch agreed with Jacob on 20 Dec 2026.

## Pitch
First-person laser turret defence. You hold a bunker against a near-future machine army in locations around the world. The genre roots are the beach-defence turret games, mixed with the feel of the light-gun robot-war arcade shooters. It's an original game: no names, art, levels or characters copied.

- Single-barrel laser turret, aimed like a light gun: a free crosshair, and the barrel swings to follow it with weight. Fixed 180-degree arc; the view slides when you aim near the screen edge.
- All lasers. **Pulse** fires rapid bolts, **Sweep** is a beam you drag across the screen, **Lance** is a charged shot that goes through everything in its path. Mode switching is instant.
- Heat never stops you. Firing fills an **Overdrive** meter: when it's full, a white-hot laser with a wider beam and blasts on every hit.
- You lose only when the bunker's health runs out.
- Nonstop arcade gameplay with minimal framing. Instant start, waves that overlap, combos, chain explosions, lots of targets, power-ups and bosses mid-wave. No coin, initials or continue screens.
- PC first: 1920x1080, mouse or light gun as an absolute pointer, controller cursor, 60 fps cap. Touch is secondary.

## Reference Research
- **Beach Head 2000** (Tsunami / Global VR arcade, 2000): fixed emplacement; endless sea, air and land waves; a trackball turret. We take: the cliff-bunker view, threats from three directions, waves you have to triage.
- **Light-gun robot-war arcade shooters (early 1990s, Midway era)**: endless machine infantry, flying hunter craft, sparks and debris on every hit, a screen that never stops moving. We take: the density, the constant feedback, the machines coming apart in pieces.
- **Modern turret games** (Sandcastle Siege, Ze Gunner, Beach Invasion series): stationary guns, weather, upgrade picks. We take: dusk and storm lighting, upgrade picks while you keep firing.
- **Feel targets**: big layered explosions (fireball, shockwave, debris, smoke column, water geyser), hit-stop, screen shake, slow motion on chains.

## Style Guide
- **Mood**: cinematic dusk war. Low orange sun, dark teal sea, smoke columns, bright cyan player lasers cutting through. The enemy's lights and bolts are red.
- **Palette**: ink `#0a0f14`, steel `#dfe8ee`, player laser cyan `#3fe8ff` (white-hot core), Overdrive white `#f4fbff`, enemy red `#ff3046`, warning amber `#ffb02e`, sea teal `#0d2a33`, dusk orange `#ff7a2e`.
- **Type**: Russo One (headings, numbers), Exo 2 500/700 (body). Neither is used by another studio game.
- **HUD**: thin and angular. Score and combo top centre, bunker health bottom left, the Overdrive meter and laser mode bottom right. No boxes over the battlefield.
- **First-person frame**: the concrete bunker aperture frames the top and sides; the turret's single barrel sits low and right of centre, with cooling fins that glow when it fires.

## Enemy Roster (Machine Army)
| Unit | Role | Kill Feel |
|---|---|---|
| Swarm drone | Fast and fragile; comes in flocks | Pops in sparks, spins into the sea |
| Hover lander | Armoured landing craft that drops troopers | Engine blows, flips over, burns on the water |
| Trooper | Robot infantry on the beach that shoots at the bunker | Splits apart, sparks |
| Gunship | Hovers and strafes the cliff | Rotor pods blow, spirals down |
| Missile skiff | Fires at the bunker | Shoot the missiles or the skiff |
| Walker | Heavy armour; Lance cuts through it | Legs buckle, core explosion |
| Fuel barge / pods | Harmless | Chain-reaction bombs |
| Boss: Leviathan carrier, Titan walker | Mid-wave bosses with weak points | Staged breakup |

## Levels (Around The World)
Coastline Fort (dusk), Desert Refinery, Arctic Radar Station, Megacity Rooftop, Jungle Dam, Mountain Pass, Machine Core.

## Tech Plan
- three.js r170 (bundled), GLTFLoader with meshopt and draco, UnrealBloom post-processing, a water shader with a real normal map.
- Models from the Game Assets library and Sketchfab (CC BY, credited); gltf-transform to WebP and meshopt.
- Recorded sounds only, from the Sonniss bundles in Game Assets (Sci-Fi Energy Weapons, explosions, robots), plus a licensed music track.
- Test hook `window.__bz`, a headless Edge on the RTX for screenshots (tools/qa/shot.mjs).

## Status 21 Dec 2026 (0.2.0)
- Rulings (Jacob): one trigger only, no mode switching; specials fire themselves on a timer (Sky Sweep, Lance Volley, Beach Strike in order, about 15 s each, faster with kills, 1 s "Incoming" warning); enemies big and close like arcade light-gun games.
- Measured with `node tools/qa/bench.mjs "?play" 50` (headless RTX; add `&uncap` for the true frame cost, but uncapped runs heat the GPU to about 83 °C, so keep them short). 0.2.0: 6.1 ms p50 / 6.2 ms p95, 170 draw calls p50 and 320 p95.
- Screen share at 0.2.0, as a share of screen height: troopers 52–57% (ledge), walkers about 42% when stopped, gunships 19–24%, dropships up to 44%, drones 3% p50 and 33% max.
- Look ruling: the cheap sea (MeshStandard, roughness 0.09, env reflection) needs its direct sun specular scaled down to 0.22 in the shader, or bloom turns the glint into a blob.

## Status 21 Dec 2026 (0.3.0)
- Rulings (Jacob): Void Ace shields make the bunker nigh invincible; blaster/flak shots, not beams (beams plus random sparks read as ricochets); larger booms; enemies readable and killable before they attack; sounds upgraded; match our light-gun games' boom strength and hit feedback.
- Tuning: shield 150 (soaks first; refills 29% a second after 2.4 s without a hit), hull 100 (hits ×0.6; repairs 1.5 a second after 6 s). Grace before attacking: drones 3 s, troopers 3 s, gunships 3.5 s, walkers 4 s. Wind-ups: 0.9–1.4 s. Attack tokens: 2, rising to 6 by 160 s.
- Measured: idle run lasts about 100 s; the demo pilot (?autoplay) held a full shield for 3 minutes; 6.1 ms p50 frame on the RTX.
- Tests: tools/qa/survive.mjs ("?autoplay" or "", seconds), tools/qa/bench.mjs. Sound audition: tools/audition/ (sources.json, build_audition.py).
- Look: Neutral tone mapping stays (AgX and ACES turn this sky green). Bloom threshold is 0.96.

## 0.4.0 (21 Dec 2026, test page)
- Test builds live in `next/` (own `src/` and `index.src.html`, `<base href="../">`, shared assets). `python tools/stage.py build <v>`; after sign-off `promote <v>`. Run QA tools on it with `PAGE=next/index.html`.
- Stutter came from shaders compiled on first use: warm-up must draw one of everything through the composer, not compile against the canvas.
- Per-frame lines and beams need life 0.06, not 0.02: they fade within the frame and look thin.
- "On screen" tests for close ground machines use chest height; feet are below the view on the ledge.
- Headless fast stepping must call cam.updateMatrixWorld, or enemies think they are off screen.
- tools/qa: balance.mjs (whole runs), fire.mjs (do machines attack), hits.mjs (body coverage), diag.mjs (frame times), run.mjs (scripted shots).
- 0.4.1: THREE.LoadingManager keeps itemsLoaded/itemsTotal private; count files in MAN.pending. The first draw of each HUD piece stalls 100-200 ms, so warmHud() draws them behind the loading screen. One unexplained headless page crash in about 60 starts (21 Dec), not reproduced in 22 more: tools/qa/starts.mjs watches for it.

## 0.5.0 (21 Dec 2026, test page)
- Stages: `next/src/stage.js` holds each stage's look, words, music and colours; `?stage=ufo` picks one. Switching stage reloads the page and starts by itself (`sessionStorage.bzGo`). Run QA tools on a stage with `STAGE=ufo`.
- Stages stand alone (Jacob): zombies, monsters and aliens are all fine.
- The main beam is `heavy()` in fx.js: a camera-facing ribbon with a pool of 16; life 0 means this frame only. Limit how far it bends or fast sweeps hook it.
- Grain came from adaptive resolution that never recovered, single-pixel sea glints and a stretched, over-compressed sky, not from a filter. Lite mode on the Intel chip makes it worse: check the renderer string first.
- Cap `outgoingLight` before bloom, or tiny mirror glints bloom into square blocks.
- Greys are skinned (`e.W.mix`); coast troopers are not. Anything using `W.mix` must check the stage: balance.mjs on BOTH stages caught a coast crash here.
- diag.mjs runs uncapped and heats the GPU (85 C once): keep it to 25 s and let it cool between runs.
- HUD bars must slide (`bar(id, k)`, translateX on their own layer), never change width: the first 1-pixel sliver of a gradient bar stalled the page 150-200 ms, on the first hit of every run. Only a real-time test (live.mjs) shows it; diag.mjs does not.

## 0.5.1 (21 Dec 2026, test page)
- No frame lock (Jacob). `FR.k` in core.js is the frame's length in 60ths; use `every(p)` for anything done "once per frame", and `shake(x * FR.k)` for steady shake. Effects with life 0.06 or less are scaled in `add()` so they never pile up.
- Repeating timers use `+= period`, and a period must not land on the end of the action it repeats in (the ship beam lost a hit at 144 fps).
- `tools/qa/rate.mjs` compares 60/144/240 steps; `tools/qa/unlock.mjs` checks the free-running loop and resolution control. Other QA tools get `?cap=60` automatically.
