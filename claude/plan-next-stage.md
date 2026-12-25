# Bunker Zero: Next Stage Options

Written 24 Dec 2026. A plan only: Jacob picks the stage and every name. Names below are placeholders. Nothing is built, and nothing here needs a download. The stage ships after 1.0 (plan-1.0.md), on the test page first.

## The Pick

| | Setting | Why | Main gap |
|---|---|---|---|
| **A (recommended)** | Zombie night: a hillside graveyard under a full moon | Best covered by the library: rigged enemies, two giants with their own attack clips, scenery, night sky and sounds. Looks like no other stage | No flying enemy |
| B | Machine factory: the place the army is built | Continues the machine war; the sci-fi hangar, railguns and Quaternius sci-fi kits are in the library | Kit pieces are simple; no new giant |
| C | Harbour at night: warships and a kraken | Destroyer, missile boat, patrol boats and cargo ship are in the library | The kraken has only 1,281 triangles, too plain to fill the horizon; close to the Coast stage |

A dinosaur island was checked and dropped: the T-rex and triceratops have under 2,000 triangles and no textures.

## Stage A In Detail

**Setting.** The tank rolls up a cemetery road between iron fences, graves and bare trees, with a crypt on one side and a ruined cottage and windmill on the other. Low fog, a large moon, warm lanterns against cold blue. The new light pools suit it.

**Rules kept.** 180 degrees, one trigger, lose only on the hull, specials fire themselves, nonstop action, enemies big and close, giants stand on the ground, bodies melt into the ground.

### Targets
| Role | In the stage | Model in the library |
|---|---|---|
| Horde (new) | Packs run at the tank from three sides. One flak burst should clear a pack | zombie_worker, zombie_runner, zombie_officer (12 to 13 thousand triangles; 3,200 in Hollis Street's light versions). Walk, run, hit, fall and scream clips |
| Boarders | Zombies that reach the tank climb the deck, large in the view, and are shot off | Same models, using the game's boarding code |
| Big zombie (new) | Truck height, slow, soaks up fire, throws a tombstone that can be shot down | zombie_officer scaled up, tombstones |
| Spider (new) | Car size, fast and low, comes out of open graves and changes direction | wolf_spider: run, walk, turn and back-up clips |
| Bombs | Unexploded bombs, as on every stage | Already in the game |
| Things to protect | 12 survivors' lanterns or chapel windows (to decide) | To decide |
| Fliers | The machine army's drones scavenging over the graves, or no fliers and more climbers | drone.glb, already in the game |

### Waves
1. **Sector 1, 80 s: the gate.** Runners in packs, the first climbers, bombs by the road. Ends with the spider boss.
2. **Sector 2, 90 s: the crypt.** Graves open near the tank, small spiders join, big zombies throw stones. Ends with the golem.
3. **Sector 3, 95 s: the hill.** Everything at once from both sides, with the moon behind the final giant.

### Giants
| Sector | Giant | Attacks it already has clips for | How the player answers |
|---|---|---|---|
| 1 | Giant wolf spider | Run, walk, turn, back up | Shoot the legs to stop a charge, then the body. Attack poses must be added; the desert mantis code is the starting point |
| 2 | Golem with eyes over its body | Charge, throw, double throw, two smashes, jump, enrage, flinch, death | Its eyes open and close on the front, back, arms and torso: shoot the open eye, and shoot down thrown rocks |
| 3 | Final giant: Jacob's call | None yet | Option 1: the golem moves here and a second machine ship takes sector 2. Option 2: a new giant zombie, which needs Jacob's OK to generate or download |

### Scenery, Sky And Sound
- Graveyard pack, cemetery fence, gravestones, old tree, two tombstone sets, Crypt of Kings, ruined cottage, wooden coffins, windmill.
- Sky: qwantani_night (Poly Haven); moon texture: moon_04.
- Sound: 30 recorded zombie clips (attack, death, groan, horde) and the horror packs. Music: from the Pixabay folder, Jacob to choose.

### Risks, Checked First
1. **Look.** Only the zombies have been seen (a preview picture). The spider, golem and scenery were judged from their file contents. First step: one still of each in the game, at the size they will be played.
2. **Horde cost.** Rigged zombies are drawn one by one today. Aim: 40 on screen with frames at or under 10 ms at 1080p. If that fails, bake the clips so a pack is one draw.
3. **Texture size.** The tombstone sets are over 50 MB each and must be cut down. Phone memory stays at or under 160 MB.
4. **Credits.** Most scenery, the spider and the golem are CC BY and must be credited in the game.

### Order Of Work
1. Style frame: sky, road, fence, graves, three zombies and the golem, one still. **Jacob says yes or no here.**
2. One sector playable: horde, climbers, spiders.
3. Giants, then waves and difficulty with the simulated players.
4. Card speed, memory, credits, sounds, loading bar count.

## What Jacob Decides
1. A, B or C.
2. If A: the final giant (option 1 or 2), and fliers or no fliers.
3. Names for the stage and giants, once the style frame exists.
